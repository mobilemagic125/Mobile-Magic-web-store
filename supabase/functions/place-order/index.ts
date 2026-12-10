import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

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

/** Keeps only characters a sku can contain, so it is safe inside a filter. */
function cleanSku(value: unknown): string {
  return typeof value === "string" ? value.trim().replace(/[^A-Za-z0-9._-]/g, "") : "";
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

  // A public endpoint can be hit by a script. Three orders from one phone in ten
  // minutes is not a customer, it is a loop, and it keeps the order desk clean.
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
