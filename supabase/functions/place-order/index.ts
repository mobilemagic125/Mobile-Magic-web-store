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
 * delivery details. Prices, product names and stock are read here from the
 * `products` table with the service role key, so a tampered cart cannot change
 * what an order costs. The `orders` and `order_items` tables have RLS on with
 * no policy for anon, so this function is the only way an order can be written.
 *
 * SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by the platform.
 */
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

// Must stay in step with STORE_CONFIG in src/lib/catalog.ts.
const FREE_SHIPPING_THRESHOLD = 500;
const SHIPPING_FEE = 50;

const MAX_LINES = 30;
const MAX_QUANTITY_PER_LINE = 20;

interface ProductRow {
  sku: string;
  name_ar: string | null;
  price_egp: number | null;
  stock: number | null;
  is_active: boolean | null;
}

interface OrderLine {
  sku: string;
  quantity: number;
}

interface CustomerInput {
  name?: unknown;
  phone?: unknown;
  alt_phone?: unknown;
  governorate?: unknown;
  address?: unknown;
  notes?: unknown;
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

function money(value: number): number {
  return Math.round(value * 100) / 100;
}

function orderReference(): string {
  // MM- + 6 digits, the same shape the storefront has always shown customers.
  return `MM-${Math.floor(100000 + Math.random() * 900000)}`;
}

function parseLines(raw: unknown): OrderLine[] | { error: string } {
  if (!Array.isArray(raw) || raw.length === 0) return { error: "السلة فاضية." };
  if (raw.length > MAX_LINES) return { error: "عدد المنتجات في الطلب كبير جداً." };

  const merged = new Map<string, number>();
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const sku = cleanSku((entry as Record<string, unknown>).sku);
    const quantityRaw = (entry as Record<string, unknown>).quantity;
    const quantity = typeof quantityRaw === "number" ? Math.floor(quantityRaw) : 0;
    if (!sku || quantity < 1) return { error: "بيانات السلة غير صحيحة." };
    if (quantity > MAX_QUANTITY_PER_LINE) {
      return { error: `أقصى كمية للمنتج الواحد ${MAX_QUANTITY_PER_LINE} قطعة.` };
    }
    merged.set(sku, (merged.get(sku) ?? 0) + quantity);
  }

  const lines = [...merged.entries()].map(([sku, quantity]) => ({ sku, quantity }));
  if (lines.length === 0) return { error: "السلة فاضية." };
  if (lines.some((line) => line.quantity > MAX_QUANTITY_PER_LINE)) {
    return { error: `أقصى كمية للمنتج الواحد ${MAX_QUANTITY_PER_LINE} قطعة.` };
  }
  return lines;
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

  // A retry of the same checkout must not create a second order.
  if (clientToken) {
    const existing = await rest(
      `orders?client_token=eq.${encodeURIComponent(clientToken)}&select=id,reference,subtotal_egp,shipping_egp,total_egp,created_at`,
    );
    if (existing.ok && Array.isArray(existing.body) && existing.body.length > 0) {
      const row = existing.body[0] as Record<string, unknown>;
      return respond({
        ok: true,
        duplicated: true,
        reference: row.reference,
        subtotal: row.subtotal_egp,
        shipping: row.shipping_egp,
        total: row.total_egp,
        created_at: row.created_at,
      });
    }
  }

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

  const parsed = parseLines(payload.items);
  if ("error" in parsed) return fail(422, "bad_cart", parsed.error);
  const lines = parsed;

  const skuFilter = lines.map((line) => `"${line.sku}"`).join(",");
  const products = await rest(
    `products?select=sku,name_ar,price_egp,stock,is_active&sku=in.(${encodeURIComponent(skuFilter)})`,
  );
  if (!products.ok) return fail(502, "catalog_unavailable", "تعذر التحقق من المنتجات، حاول تاني.");
  const rows = Array.isArray(products.body) ? (products.body as ProductRow[]) : [];
  const bySku = new Map(rows.map((row) => [row.sku, row]));

  const problems: { sku: string; reason: string; available: number }[] = [];
  const priced = lines.map((line) => {
    const row = bySku.get(line.sku);
    if (!row || row.is_active === false) {
      problems.push({ sku: line.sku, reason: "unavailable", available: 0 });
      return { ...line, price: 0, name: "" };
    }
    const price = typeof row.price_egp === "number" ? row.price_egp : 0;
    const stock = typeof row.stock === "number" ? row.stock : 0;
    if (price <= 0) problems.push({ sku: line.sku, reason: "no_price", available: stock });
    else if (stock < line.quantity) {
      problems.push({ sku: line.sku, reason: "out_of_stock", available: stock });
    }
    return { ...line, price, name: row.name_ar ?? line.sku };
  });

  if (problems.length > 0) {
    return fail(
      409,
      "cart_rejected",
      "في منتجات في سلتك اتغيرت (السعر أو الكمية المتاحة). راجع السلة وحاول تاني.",
      problems,
    );
  }

  const subtotal = money(priced.reduce((sum, line) => sum + line.price * line.quantity, 0));
  const shipping = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
  const total = money(subtotal + shipping);

  let order: Record<string, unknown> | null = null;
  let lastError = "";
  for (let attempt = 0; attempt < 6 && !order; attempt += 1) {
    const reference = orderReference();
    const inserted = await rest("orders?select=id,reference,created_at", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        reference,
        status: "pending",
        payment_method: "cod",
        customer_name: name,
        customer_phone: phone,
        alt_phone: altPhone || null,
        governorate,
        address,
        notes: notes || null,
        subtotal_egp: subtotal,
        shipping_egp: shipping,
        total_egp: total,
        client_token: clientToken,
      }),
    });

    if (inserted.ok && Array.isArray(inserted.body) && inserted.body.length > 0) {
      order = inserted.body[0] as Record<string, unknown>;
      break;
    }

    lastError = JSON.stringify(inserted.body ?? "");
    // A repeat of the same checkout that slipped past the check above.
    if (clientToken && lastError.includes("orders_client_token_key")) {
      const again = await rest(
        `orders?client_token=eq.${encodeURIComponent(clientToken)}&select=id,reference,subtotal_egp,shipping_egp,total_egp,created_at`,
      );
      if (again.ok && Array.isArray(again.body) && again.body.length > 0) {
        const row = again.body[0] as Record<string, unknown>;
        return respond({
          ok: true,
          duplicated: true,
          reference: row.reference,
          subtotal: row.subtotal_egp,
          shipping: row.shipping_egp,
          total: row.total_egp,
          created_at: row.created_at,
        });
      }
    }
    // Otherwise the reference collided; loop and draw another one.
  }

  if (!order) {
    console.error("order insert failed", lastError);
    return fail(500, "insert_failed", "تعذر تسجيل الطلب، حاول تاني.");
  }

  const orderId = order.id as string;
  const itemsInsert = await rest("order_items", {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify(
      priced.map((line) => ({
        order_id: orderId,
        sku: line.sku,
        name_snapshot: line.name,
        quantity: line.quantity,
        unit_price_egp: line.price,
      })),
    ),
  });

  if (!itemsInsert.ok) {
    // An order without its items is worse than no order: undo it.
    console.error("order_items insert failed", JSON.stringify(itemsInsert.body));
    await rest(`orders?id=eq.${orderId}`, { method: "DELETE" });
    return fail(500, "insert_failed", "تعذر تسجيل الطلب، حاول تاني.");
  }

  return respond({
    ok: true,
    reference: order.reference,
    created_at: order.created_at,
    subtotal,
    shipping,
    total,
    items: priced.map((line) => ({
      sku: line.sku,
      name: line.name,
      quantity: line.quantity,
      unit_price: line.price,
      line_total: money(line.price * line.quantity),
    })),
  });
});
