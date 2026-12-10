import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

/**
 * The assistant answers from the live `products` table instead of a pasted
 * catalog, so prices and stock in a reply always match the storefront.
 * SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by the platform.
 */
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

interface ProductRow {
  sku: string;
  name_ar: string | null;
  brand: string | null;
  price_egp: number | null;
  compare_price_egp: number | null;
  stock: number | null;
  compatibility: string | null;
}

const STOP_WORDS = new Set([
  "عايز", "عاوز", "عايزة", "عاوزة", "عندك", "عندكم", "بكام", "كام", "سعر", "أسعار", "اسعار",
  "من", "في", "على", "عن", "ايه", "إيه", "هل", "لو", "ممكن", "محتاج", "محتاجة", "يا", "و",
  "او", "أو", "ده", "دي", "بس", "مع", "فيه", "فيها", "قولي", "قولى", "بتبيع", "بتبيعوا",
  "ازيك", "إزيك", "مرحبا", "سلام", "ازاي", "إزاي", "بتعمل", "اكون", "يكون",
  "price", "prices", "how", "much", "do", "you", "have", "the", "for", "with", "and",
  "or", "is", "are", "want", "need", "in", "on", "me", "my", "your", "what",
]);

/** Split what the customer typed into searchable words. */
function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .split(" ")
    .filter((word) => word.length >= 2 && !STOP_WORDS.has(word))
    .slice(0, 8);
}

async function searchProducts(term: string): Promise<ProductRow[]> {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) return [];

  const tokens = tokenize(term);

  const params = new URLSearchParams();
  params.set("select", "sku,name_ar,brand,price_egp,compare_price_egp,stock,compatibility");
  params.set("is_active", "not.is.false");
  if (tokens.length > 0) {
    // Any word the customer typed may match; `*` is PostgREST's alias for `%`.
    const clauses = tokens.flatMap((token) => [
      `name_ar.ilike.*${token}*`,
      `brand.ilike.*${token}*`,
      `compatibility.ilike.*${token}*`,
    ]);
    params.set("or", `(${clauses.join(",")})`);
  }
  params.set("order", "price_egp.asc");
  params.set("limit", "60");

  const response = await fetch(`${SUPABASE_URL}/rest/v1/products?${params.toString()}`, {
    headers: {
      apikey: SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
    },
  });

  if (!response.ok) throw new Error(`catalog query failed: ${response.status}`);
  const rows = (await response.json()) as ProductRow[];

  // Rows that match more of the customer's words come first; ties keep price order.
  const score = (row: ProductRow) => {
    const haystack = `${row.name_ar ?? ""} ${row.brand ?? ""} ${row.compatibility ?? ""}`.toLowerCase();
    return tokens.reduce((total, token) => total + (haystack.includes(token) ? 1 : 0), 0);
  };
  return rows.sort((a, b) => score(b) - score(a)).slice(0, 15);
}

function formatCatalog(rows: ProductRow[]): string {
  if (rows.length === 0) {
    return "لا توجد منتجات مطابقة في قاعدة البيانات لهذا السؤال.";
  }

  return rows
    .map((row) => {
      const price = row.price_egp && row.price_egp > 0 ? `${row.price_egp} ج.م` : "السعر قيد التحديث";
      const compare =
        row.compare_price_egp && row.price_egp && row.compare_price_egp > row.price_egp
          ? ` (بدل ${row.compare_price_egp} ج.م)`
          : "";
      const stock = row.stock && row.stock > 0 ? `متوفر ${row.stock} قطعة` : "غير متوفر حالياً";
      return [
        `- ${row.name_ar ?? row.sku}`,
        row.brand ? `الماركة: ${row.brand}` : null,
        `السعر: ${price}${compare}`,
        stock,
        row.compatibility ? `متوافق مع: ${row.compatibility}` : null,
        `الكود: ${row.sku}`,
      ]
        .filter(Boolean)
        .join(" | ");
    })
    .join("\n");
}

const SYSTEM_PROMPT = (catalog: string) => `أنت مساعد ذكي لمتجر Mobile Magic - متجر إكسسوارات موبايلات في مصر.

== منتجات مطابقة لسؤال العميل (مقروءة الآن من قاعدة بيانات المتجر) ==
${catalog}

== معلومات عامة ==
- شحن مجاني للطلبات أكثر من 500 ج.م
- الدفع عند الاستلام متاح
- ضمان استبدال على كل المنتجات
- الشحن خلال 2-5 أيام عمل

== تعليمات ==
- ساعد العملاء باللهجة المصرية بشكل ودود ومختصر
- استخدم الأسعار والتوافر المذكورة أعلاه فقط، ولا تخترع منتجات أو أسعاراً غير موجودة
- لو المنتج اللي العميل بيسأل عنه مش في القائمة، قول له إنك مش لاقيه في الكتالوج الحالي واقترح يبعتلنا على واتساب أو يبحث في صفحة المتجر
- لو السعر مكتوب "قيد التحديث" قول للعميل إن السعر بيتأكد مع الفريق
- لو العميل مش متأكد إيه اللي محتاجه، اسأله عن نوع موبايله واستخدامه`;

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { messages } = await req.json();
    const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");
    if (!GEMINI_API_KEY) throw new Error("GEMINI_API_KEY is not configured");

    const lastUserMessage = [...(messages ?? [])]
      .reverse()
      .find((message: { role: string }) => message.role === "user");
    const term = String(lastUserMessage?.content ?? "");

    let catalog = "تعذر تحميل الكتالوج الآن.";
    try {
      catalog = formatCatalog(await searchProducts(term));
    } catch (error) {
      console.error("catalog lookup failed:", error);
    }

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${GEMINI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gemini-flash-lite-latest",
          messages: [
            { role: "system", content: SYSTEM_PROMPT(catalog) },
            ...(messages ?? []),
          ],
        }),
      },
    );

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ reply: "عذراً، في ضغط حالياً. حاول تاني بعد شوية." }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ reply: "عذراً، الخدمة غير متاحة حالياً." }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const detail = await response.text();
      console.error("AI gateway error:", response.status, detail);
      throw new Error("AI gateway error");
    }

    const data = await response.json();
    const reply = data.choices?.[0]?.message?.content || "عذراً، مقدرش أساعدك دلوقتي.";

    return new Response(JSON.stringify({ reply }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("chat error:", e);
    return new Response(JSON.stringify({ reply: "عذراً، حدث خطأ. حاول مرة تانية." }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
