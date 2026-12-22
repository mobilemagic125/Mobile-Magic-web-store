import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
// Kept identical to src/lib/phone.ts on purpose: this function is deployed on
// its own, and a test compares the two copies so they cannot drift apart.

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

/**
 * Records a store order on the server.
 *
 * The browser sends only what the customer chose: sku + quantity, plus the
 * delivery details. The work itself happens in the database function
 * `place_order` (see supabase/migrations/20261210140000_stock.sql), which runs
 * as one transaction: it locks the product rows, checks the real price and the
 * real stock, writes the order and its items and takes the stock down. Two
 * customers racing for the last unit cannot both win, and stock never goes
 * below zero.
 *
 * `orders` and `order_items` have RLS on with no policy for anon, so this
 * function is the only way an order can be written.
 *
 * SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by the platform.
 */
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

const MAX_LINES = 30;
const MAX_QUANTITY_PER_LINE = 20;

// Nothing longer than a real person types. A minimum was checked before; without
// a maximum one request can put megabytes into the order row and the alert email.
// Turnstile: the human check in front of the order button. The secret lives in
// the function's environment (TURNSTILE_SECRET_KEY), never in the site.
const TURNSTILE_SECRET = Deno.env.get("TURNSTILE_SECRET_KEY") ?? "";
const TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/**
 * Checks a Turnstile token with Cloudflare. Tokens are single use: a second
 * verification of the same token is refused by Cloudflare as a duplicate.
 */
async function turnstilePasses(token: string, ip: string): Promise<boolean> {
  if (!TURNSTILE_SECRET || !token) return false;
  try {
    const form = new URLSearchParams();
    form.set("secret", TURNSTILE_SECRET);
    form.set("response", token);
    if (ip) form.set("remoteip", ip);
    const response = await fetch(TURNSTILE_VERIFY_URL, { method: "POST", body: form });
    if (!response.ok) {
      console.error("turnstile verify http", response.status);
      return false;
    }
    const result = (await response.json()) as { success?: boolean; "error-codes"?: string[] };
    if (result.success !== true) {
      console.error("turnstile rejected", JSON.stringify(result["error-codes"] ?? []));
      return false;
    }
    return true;
  } catch (error) {
    console.error("turnstile verify failed", error instanceof Error ? error.message : String(error));
    return false;
  }
}

const MAX_NAME = 80;
const MAX_PHONE = 20;
const MAX_GOVERNORATE = 40;
const MAX_ADDRESS = 300;
const MAX_NOTES = 500;

// Per client address, on top of the per-phone rule below. Generous on purpose:
// Egyptian mobile carriers put many customers behind one address, so this is a
// backstop against a script, not a per-customer quota.
const IP_ORDERS_PER_10_MIN = 10;
const IP_ORDERS_PER_HOUR = 40;

interface CustomerInput {
  name?: unknown;
  phone?: unknown;
  alt_phone?: unknown;
  governorate?: unknown;
  address?: unknown;
  notes?: unknown;
}

interface CartLine {
  sku: string;
  quantity: number;
}

interface RejectedLine {
  sku?: string;
  name?: string;
  reason?: string;
  available?: number;
}

function respond(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" },
  });
}

function fail(status: number, code: string, error: string, details?: unknown) {
  return respond({ ok: false, code, error, details: details ?? null }, status);
}

async function rest(path: string, init: RequestInit = {}) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  const text = await response.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }
  return { ok: response.ok, status: response.status, body: parsed };
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

interface OrderAlertInput {
  reference: string;
  name: string;
  phone: string;
  altPhone: string;
  governorate: string;
  address: string;
  notes: string;
  items: unknown;
  subtotal?: number;
  shipping?: number;
  total?: number;
}

/** Governorate id to the name the owner reads in the alert. */
const GOVERNORATE_NAMES: Record<string, string> = {
  cairo: "القاهرة",
  giza: "الجيزة",
  alex: "الإسكندرية",
  qalyubia: "القليوبية",
  dakahlia: "الدقهلية",
  sharqia: "الشرقية",
  gharbia: "الغربية",
  monufia: "المنوفية",
  beheira: "البحيرة",
  "kafr-el-sheikh": "كفر الشيخ",
  damietta: "دمياط",
  ismailia: "الإسماعيلية",
  "port-said": "بورسعيد",
  suez: "السويس",
  fayoum: "الفيوم",
  "beni-suef": "بني سويف",
  minya: "المنيا",
  asyut: "أسيوط",
  sohag: "سوهاج",
  qena: "قنا",
  luxor: "الأقصر",
  aswan: "أسوان",
  "red-sea": "البحر الأحمر",
  matrouh: "مطروح",
  "north-sinai": "شمال سيناء",
  "south-sinai": "جنوب سيناء",
  "new-valley": "الوادي الجديد",
};

/** A whole number for the subject line: no decimals, no currency symbol. */
function plainAmount(value: number | undefined): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "0";
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

function governorateName(id: string): string {
  return GOVERNORATE_NAMES[id] ?? id;
}

function money(value: number | undefined): string {
  return typeof value === "number" && Number.isFinite(value) ? `${value} ج.م` : "—";
}

function alertLines(items: unknown): string[] {
  if (!Array.isArray(items)) return [];
  return items.map((entry) => {
    if (!entry || typeof entry !== "object") return "";
    const line = entry as Record<string, unknown>;
    const name = text(line.name) || text(line.sku);
    const quantity = typeof line.quantity === "number" ? line.quantity : 1;
    const unit = typeof line.unit_price === "number" ? line.unit_price : line.price;
    const price = typeof unit === "number" ? ` — ${unit * quantity} ج.م` : "";
    return `• ${name} × ${quantity}${price}`;
  });
}

/**
 * Emails the shop owner about a new order.
 *
 * Runs after the order is already committed and never rejects: a broken alert
 * must not turn a recorded order into a failed checkout.
 */
async function sendOrderAlert(order: OrderAlertInput): Promise<void> {
  try {
    const apiKey = Deno.env.get("RESEND_API_KEY") ?? "";
    if (!apiKey) return;

    const lines = alertLines(order.items);
    const body = [
      `طلب جديد ${order.reference}`,
      "",
      `الاسم: ${order.name}`,
      `الموبايل: ${order.phone}`,
      order.altPhone ? `رقم بديل: ${order.altPhone}` : "",
      `المحافظة: ${governorateName(order.governorate)}`,
      `العنوان: ${order.address}`,
      order.notes ? `ملاحظات: ${order.notes}` : "",
      "",
      "المنتجات:",
      ...lines,
      "",
      `المجموع الفرعي: ${money(order.subtotal)}`,
      `الشحن: ${money(order.shipping)}`,
      `الإجمالي عند الاستلام: ${money(order.total)}`,
      "",
      customerWhatsAppLink(order.phone) ? `واتساب العميل: ${customerWhatsAppLink(order.phone)}` : "",
    ]
      .filter((line) => line !== "")
      .join("\n");

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "onboarding@resend.dev",
        to: ["mahmoudslamaai1@gmail.com"],
        // Arabic only, with plain digits: Latin letters in the subject scramble
        // the bidi order inside a phone notification.
        subject: `طلب جديد رقم ${order.reference.replace(/^MM-/, "")} بمبلغ ${plainAmount(order.total)} جنيه`,
        text: body,
      }),
    });
    const text = await response.text();
    if (!response.ok) {
      console.error("order alert rejected", response.status, text.slice(0, 240));
    } else {
      console.log("order alert sent", response.status, text.slice(0, 120));
    }
  } catch (error) {
    console.error("order alert failed", error instanceof Error ? error.message : String(error));
  }
}

function cleanSku(value: unknown): string {
  return typeof value === "string" ? value.trim().replace(/[^A-Za-z0-9._-]/g, "") : "";
}

/**
 * A customer's number as an international Egyptian WhatsApp number, or null
 * when it is not one. Egypt is 20, and a local mobile is 01X XXXXXXXX, so the
 * leading zero is replaced by the country code: 01001266115 -> 201001266115.
 */
function toEgyptWhatsAppNumber(value: string | null | undefined): string | null {
  const raw = (value ?? "").trim();
  if (!raw) return null;

  let digits = raw.replace(/[^\d]/g, "");
  if (!digits) return null;

  if (digits.startsWith("00")) digits = digits.slice(2);

  if (digits.startsWith("20")) {
    return /^20(10|11|12|15)\d{8}$/.test(digits) ? digits : null;
  }

  if (digits.startsWith("0")) {
    const national = digits.slice(1);
    return /^(10|11|12|15)\d{8}$/.test(national) ? `20${national}` : null;
  }

  return /^(10|11|12|15)\d{8}$/.test(digits) ? `20${digits}` : null;
}

/** A wa.me link for a customer's number, or null when the number is unusable. */
function customerWhatsAppLink(
  phone: string | null | undefined,
  text?: string,
): string | null {
  const number = toEgyptWhatsAppNumber(phone);
  if (!number) return null;
  const base = `https://wa.me/${number}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

function normalizePhone(value: string): string {
  return value.replace(/[\s\-()]/g, "").replace(/^\+?2/, "");
}

function isValidEgyptPhone(value: string): boolean {
  return /^01[0125]\d{8}$/.test(normalizePhone(value));
}

function parseLines(raw: unknown): CartLine[] | { error: string } {
  if (!Array.isArray(raw) || raw.length === 0) return { error: "السلة فاضية." };
  if (raw.length > MAX_LINES) return { error: "عدد المنتجات في الطلب كبير جداً." };

  const lines: CartLine[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const sku = cleanSku((entry as Record<string, unknown>).sku);
    const quantityRaw = (entry as Record<string, unknown>).quantity;
    const quantity = typeof quantityRaw === "number" ? Math.floor(quantityRaw) : 0;
    if (!sku || quantity < 1) return { error: "بيانات السلة غير صحيحة." };
    if (quantity > MAX_QUANTITY_PER_LINE) {
      return { error: `أقصى كمية للمنتج الواحد ${MAX_QUANTITY_PER_LINE} قطعة.` };
    }
    lines.push({ sku, quantity });
  }
  if (lines.length === 0) return { error: "السلة فاضية." };
  return lines;
}

/** Turns the rejected lines into one Arabic sentence naming each product. */
function describeProblems(details: RejectedLine[]): string {
  const parts = details.map((line) => {
    const name = line.name || line.sku || "";
    const available = typeof line.available === "number" ? line.available : 0;
    if (line.reason === "out_of_stock") {
      return available > 0
        ? `متبقي ${available} قطعة فقط من «${name}»`
        : `«${name}» خلص من المخزن`;
    }
    if (line.reason === "no_price") return `«${name}» سعره قيد التحديث دلوقتي`;
    return `«${name}» مش متوفر حالياً`;
  });
  return `مش قادرين نكمل الطلب: ${parts.join("، ")}. راجع السلة وحاول تاني.`;
}

/** The customer's address, as the platform's proxy reports it. */
function clientIp(req: Request): string {
  const forwarded = (req.headers.get("x-forwarded-for") ?? "").split(",")[0]?.trim();
  return forwarded || req.headers.get("x-real-ip") || req.headers.get("cf-connecting-ip") || "";
}

/**
 * Counts one request against a bucket. Fails open: a broken limiter must never
 * turn a customer's checkout into an error.
 */
async function withinRateLimit(
  bucket: string,
  subject: string,
  limit: number,
  windowSeconds: number,
): Promise<boolean> {
  try {
    const response = await rest("rpc/rate_limit_hit", {
      method: "POST",
      body: JSON.stringify({
        p_bucket: bucket,
        p_subject: subject,
        p_limit: limit,
        p_window_seconds: windowSeconds,
      }),
    });
    if (!response.ok) return true;
    return response.body !== false;
  } catch (error) {
    console.error("rate limit check failed", error instanceof Error ? error.message : String(error));
    return true;
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return fail(405, "method_not_allowed", "طريقة غير مدعومة.");

  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return fail(500, "not_configured", "إعدادات الخادم غير مكتملة.");
  }

  let payload: Record<string, unknown>;
  try {
    payload = (await req.json()) as Record<string, unknown>;
  } catch {
    return fail(400, "bad_json", "تعذر قراءة الطلب.");
  }

  const customer = (payload.customer ?? {}) as CustomerInput;
  const clientToken = text(payload.client_token).slice(0, 64) || null;

  const name = text(customer.name);
  const phone = text(customer.phone);
  const altPhone = text(customer.alt_phone);
  const governorate = text(customer.governorate);
  const address = text(customer.address);
  const notes = text(customer.notes);

  if (name.length < 3) return fail(422, "bad_name", "يرجى كتابة الاسم بالكامل.");
  if (name.length > MAX_NAME || phone.length > MAX_PHONE || altPhone.length > MAX_PHONE
      || governorate.length > MAX_GOVERNORATE || address.length > MAX_ADDRESS
      || notes.length > MAX_NOTES) {
    return fail(422, "bad_input", "البيانات أطول من المسموح، راجع الاسم والعنوان والملاحظات.");
  }
  if (!isValidEgyptPhone(phone)) {
    return fail(422, "bad_phone", "يرجى إدخال رقم موبايل مصري صحيح.");
  }
  if (altPhone && !isValidEgyptPhone(altPhone)) {
    return fail(422, "bad_alt_phone", "الرقم البديل غير صحيح.");
  }
  if (!governorate) return fail(422, "bad_governorate", "يرجى اختيار المحافظة.");
  if (address.length < 8) return fail(422, "bad_address", "يرجى كتابة العنوان بالتفصيل.");

  const parsed = parseLines(payload.items);
  if ("error" in parsed) return fail(422, "bad_cart", parsed.error);

  // A public endpoint can be hit by a script. Count the requests from this
  // address before anything is written, then the orders from this phone.
  const ip = clientIp(req);
  const shortWindow = await withinRateLimit("place-order-ip-10m", ip, IP_ORDERS_PER_10_MIN, 600);
  const longWindow = shortWindow
    ? await withinRateLimit("place-order-ip-1h", ip, IP_ORDERS_PER_HOUR, 3600)
    : false;
  if (!shortWindow || !longWindow) {
    return fail(
      429,
      "too_many_requests",
      "وصلنا طلبات كتير من نفس الاتصال دلوقتي. جرّب تاني بعد شوية أو كلمنا على واتساب.",
    );
  }

  // A human check before anything is written. A missing, expired or reused
  // token is refused here, ahead of the order function, so a failed challenge
  // can never take stock or create an order.
  const turnstileToken = text(payload.turnstile_token);
  if (!TURNSTILE_SECRET) {
    console.error("TURNSTILE_SECRET_KEY is not set");
    return fail(
      503,
      "turnstile_unavailable",
      "خدمة تأكيد الطلب مش متاحة دلوقتي. كلمنا على واتساب ونكمل طلبك.",
    );
  }
  if (!(await turnstilePasses(turnstileToken, ip))) {
    return fail(
      403,
      "turnstile_failed",
      "التحقق من إنك مش روبوت محتاج يتعمل تاني. اضغط تأكيد الطلب مرة كمان.",
    );
  }

  // Three orders from one phone in ten minutes is not a customer, it is a loop,
  // and it keeps the order desk clean.
  const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const recent = await rest(
    `orders?customer_phone=eq.${encodeURIComponent(phone)}&created_at=gte.${encodeURIComponent(
      tenMinutesAgo,
    )}&select=id`,
  );
  if (recent.ok && Array.isArray(recent.body) && recent.body.length >= 3) {
    return fail(
      429,
      "too_many_orders",
      "وصلنا أكتر من طلب من الرقم ده دلوقتي. جرّب تاني بعد شوية أو كلمنا على واتساب.",
    );
  }

  // One transaction inside the database: price check, stock check, order,
  // items and the stock taken down together.
  const rpc = await rest("rpc/place_order", {
    method: "POST",
    body: JSON.stringify({
      p_customer_name: name,
      p_phone: phone,
      p_alt_phone: altPhone,
      p_governorate: governorate,
      p_address: address,
      p_notes: notes,
      p_items: parsed,
      p_client_token: clientToken,
    }),
  });

  if (!rpc.ok) {
    console.error("place_order rpc failed", rpc.status, JSON.stringify(rpc.body));
    return fail(500, "insert_failed", "تعذر تسجيل الطلب، حاول تاني.");
  }

  const result = (rpc.body ?? {}) as {
    ok?: boolean;
    code?: string;
    error?: string;
    details?: RejectedLine[];
    reference?: string;
    duplicated?: boolean;
    created_at?: string;
    subtotal?: number;
    shipping?: number;
    total?: number;
    items?: unknown;
  };

  if (result.ok !== true) {
    if (result.code === "cart_rejected") {
      const details = Array.isArray(result.details) ? result.details : [];
      return respond(
        { ok: false, code: "cart_rejected", error: describeProblems(details), details },
        409,
      );
    }
    if (result.code === "bad_cart") {
      return fail(422, "bad_cart", result.error ?? "بيانات السلة غير صحيحة.");
    }
    return fail(500, "insert_failed", "تعذر تسجيل الطلب، حاول تاني.");
  }

  // The order is recorded. Tell the owner now, outside the response path, so a
  // slow or broken alert never delays or fails the customer's checkout.
  if (!result.duplicated) {
    const alert = sendOrderAlert({
      reference: result.reference ?? "",
      name,
      phone,
      altPhone,
      governorate,
      address,
      notes,
      items: result.items,
      subtotal: result.subtotal,
      shipping: result.shipping,
      total: result.total,
    });
    const runtime = (globalThis as { EdgeRuntime?: { waitUntil?: (p: Promise<unknown>) => void } })
      .EdgeRuntime;
    if (typeof runtime?.waitUntil === "function") {
      runtime.waitUntil(alert);
    } else {
      await Promise.race([alert, new Promise((resolve) => setTimeout(resolve, 2000))]);
    }
  }

  return respond({
    ok: true,
    reference: result.reference,
    duplicated: Boolean(result.duplicated),
    created_at: result.created_at ?? null,
    subtotal: result.subtotal,
    shipping: result.shipping,
    total: result.total,
    items: result.items ?? [],
  });
});
