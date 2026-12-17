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
  "عايز", "عاوز", "عايزه", "عاوزه", "عندك", "عندكم", "بكام", "كام", "سعر", "اسعار", "من", "في",
  "علي", "عن", "ايه", "هل", "لو", "ممكن", "محتاج", "محتاجه", "يا", "و", "او", "ده", "دي", "بس",
  "مع", "فيه", "فيها", "قولي", "بتبيع", "بتبيعوا", "ازيك", "مرحبا", "سلام", "ازاي", "اكون", "يكون",
  "price", "prices", "how", "much", "do", "you", "have", "the", "for", "with", "and", "or", "is",
  "are", "want", "need", "in", "on", "me", "my", "your", "what",
  "رخيص", "رخيصه", "غالي", "ارخص", "افضل", "احسن", "cheap", "cheapest", "best",
]);

/** Arabic spelling varies (hamza, taa marbuta, yaa). Fold it before matching. */
function normalizeArabic(word: string): string {
  return word
    .replace(/[\u064B-\u0652\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/[ىئ]/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ة/g, "ه");
}

/** Words that name a shop section. They pick the category, not a search term. */
const CATEGORY_KEYWORDS: Record<string, string> = {
  "جراب": "mobile-cases", "جرابات": "mobile-cases", "كفر": "mobile-cases", "كفرز": "mobile-cases",
  "كفرات": "mobile-cases", "case": "mobile-cases", "cases": "mobile-cases", "cover": "mobile-cases",
  "bumper": "mobile-cases",
  "اسكرين": "screen-protectors", "اسكرينه": "screen-protectors", "سكرينه": "screen-protectors",
  "سكرينات": "screen-protectors", "protector": "screen-protectors", "screen": "screen-protectors",
  "glass": "screen-protectors",
  "شاحن": "chargers", "شواحن": "chargers", "charger": "chargers", "chargers": "chargers",
  "كابل": "cables-adapters", "كابلات": "cables-adapters", "سلك": "cables-adapters",
  "cable": "cables-adapters", "adapter": "cables-adapters", "adaptor": "cables-adapters",
  "باوربانك": "power-banks", "باور": "power-banks", "بانك": "power-banks",
  "powerbank": "power-banks", "bank": "power-banks",
  "سماعه": "audio", "سماعات": "audio", "هيدفون": "audio", "ايربودز": "audio", "earphone": "audio",
  "earphones": "audio", "headphone": "audio", "headphones": "audio", "earbuds": "audio",
  "speaker": "audio", "سبيكر": "audio", "سبيكرات": "audio",
  "حامل": "holders-stands", "حاملات": "holders-stands", "ستاند": "holders-stands",
  "holder": "holders-stands", "stand": "holders-stands",
  "ساعه": "watches-accessories", "ساعات": "watches-accessories", "watch": "watches-accessories",
  "watches": "watches-accessories",
  "فلاشه": "storage", "فلاشات": "storage", "ميموري": "storage", "memory": "storage", "flash": "storage",
  "اضاءه": "lighting-photo", "light": "lighting-photo",
  "تصليح": "repair-tools",
};

/** Brand and phone names the customer says in Arabic but the catalog stores in Latin. */
const WORD_ALIASES: Record<string, string> = {
  "انكر": "anker", "موكسوم": "moxom", "لايتو": "lito", "اورايمو": "oraimo", "جويروم": "joyroom",
  "ماجنتيك": "majentik", "مجنتك": "majentik", "سامسونج": "samsung", "ابل": "apple",
  "ايفون": "iphone", "ايباد": "ipad", "شاومي": "xiaomi", "ريدمي": "redmi", "اوبو": "oppo",
  "ريلمي": "realme", "هونر": "honor", "هواوي": "huawei", "نوكيا": "nokia", "انفينكس": "infinix",
  "تكنو": "tecno", "فيفو": "vivo", "موتورولا": "motorola", "بيسوس": "baseus", "ساوندكور": "soundcore",
  "ستارت": "start", "اونيمست": "onemust", "سيليبريت": "celebrat", "ريمكس": "remax",
  "بلوتوث": "bluetooth", "لاسلكي": "wireless", "لاسلكيه": "wireless", "ايربود": "earbud",
  "ايربودز": "earbuds", "تاتش": "touch",
};

/** Split what the customer typed into searchable words. */
function tokenize(text: string): string[] {
  return normalizeArabic(text.toLowerCase())
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .split(" ")
    .filter((word) => word.length >= 2 && !STOP_WORDS.has(word))
    .slice(0, 8);
}

async function queryProducts(
  keywords: string[],
  categorySlug: string | null,
): Promise<ProductRow[]> {
  const params = new URLSearchParams();
  params.set("select", "sku,name_ar,brand,price_egp,compare_price_egp,stock,compatibility");
  params.set("is_active", "not.is.false");
  if (categorySlug) params.set("category_slug", `eq.${categorySlug}`);
  if (keywords.length > 0) {
    // Any word the customer typed may match; `*` is PostgREST's alias for `%`.
    const clauses = keywords.flatMap((keyword) => [
      `name_ar.ilike.*${keyword}*`,
      `brand.ilike.*${keyword}*`,
      `compatibility.ilike.*${keyword}*`,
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
  return (await response.json()) as ProductRow[];
}

async function searchProducts(term: string): Promise<ProductRow[]> {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) return [];

  let categorySlug: string | null = null;
  const keywords: string[] = [];
  for (const token of tokenize(term)) {
    const category = CATEGORY_KEYWORDS[token];
    if (category) {
      if (!categorySlug) categorySlug = category;
      continue;
    }
    keywords.push(WORD_ALIASES[token] ?? token);
  }

  // Search inside the section and across the whole catalog, so a model code the
  // customer typed still finds its product even if it sits in another section.
  const batches = await Promise.all([
    queryProducts(keywords, categorySlug),
    categorySlug && keywords.length > 0 ? queryProducts(keywords, null) : Promise.resolve([]),
  ]);
  const seen = new Set<string>();
  let rows: ProductRow[] = [];
  for (const batch of batches) {
    for (const row of batch) {
      if (seen.has(row.sku)) continue;
      seen.add(row.sku);
      rows.push(row);
    }
  }
  // Nothing matched the words but the section is known: show that section instead.
  if (rows.length === 0 && keywords.length > 0 && categorySlug) {
    rows = await queryProducts([], categorySlug);
  }

  // Rows that match more of the customer's words come first; ties keep price order.
  const score = (row: ProductRow) => {
    const haystack = `${row.name_ar ?? ""} ${row.brand ?? ""} ${row.compatibility ?? ""}`.toLowerCase();
    return keywords.reduce((total, keyword) => total + (haystack.includes(keyword) ? 1 : 0), 0);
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
- الدفع عند الاستلام متاح
- رقم واتساب خدمة العملاء: 0100 126 6115
- صفحة الاستبدال والاسترجاع في المتجر: /returns

== تعليمات ==
- ساعد العملاء باللهجة المصرية بشكل ودود ومختصر
- استخدم الأسعار والتوافر المذكورة أعلاه فقط، ولا تخترع منتجات أو أسعاراً غير موجودة
- لو المنتج اللي العميل بيسأل عنه مش في القائمة، قول له إنك مش لاقيه في الكتالوج الحالي واقترح يبعتلنا على واتساب أو يبحث في صفحة المتجر
- لو السعر مكتوب "قيد التحديث" قول للعميل إن السعر بيتأكد مع الفريق
- ممنوع تماماً تأليف أي سياسة أو رقم: لو العميل سأل عن الشحن أو تكلفة الشحن أو مدة التوصيل أو الاستبدال أو الاسترجاع أو الضمان أو مواعيد التسليم، ومعلومة الإجابة مش موجودة حرفياً في المعلومات فوق، قول له بصراحة إنك مش عارف الإجابة الأكيدة، وانصحه يتواصل مع خدمة العملاء على واتساب 0100 126 6115 أو يفتح صفحة الاستبدال والاسترجاع في المتجر. متقولش إن الشحن مجاني، ومتحددش مدة توصيل، ومتقولش إن عندنا استبدال بس من غير استرجاع.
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
