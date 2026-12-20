import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

/**
 * The assistant answers store facts (shipping, returns, warranty, contact,
 * ordering, payment, price and stock) from the database and from the wording
 * the storefront itself uses, without calling a model. Gemini only handles the
 * open-ended remainder (recommendations, comparisons, "which one fits my
 * phone"), and if it throttles, times out or errors the reply falls back to
 * catalogue results plus the WhatsApp handover. It never invents a policy.
 *
 * SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by the platform.
 */
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

const WHATSAPP_DISPLAY = "0100 126 6115";
const RETURNS_PATH = "/returns";

interface ProductRow {
  sku: string;
  category_slug: string | null;
  name_ar: string | null;
  brand: string | null;
  price_egp: number | null;
  compare_price_egp: number | null;
  stock: number | null;
  compatibility: string | null;
}

interface ShippingRateRow {
  governorate_id: string;
  name_ar: string | null;
  fee_egp: number | null;
  eta_text: string | null;
  is_active: boolean | null;
}

const CATEGORY_LABELS: Record<string, string> = {
  "mobile-cases": "جرابات",
  "screen-protectors": "اسكرينات",
  "chargers": "شواحن",
  "cables-adapters": "كابلات",
  "power-banks": "باور بانك",
  "audio": "سماعات",
  "holders-stands": "حاملات وستاندات",
  "watches-accessories": "ساعات وإكسسواراتها",
  "storage": "فلاشات وميموري",
  "lighting-photo": "إضاءة وتصوير",
  "repair-tools": "أدوات تصليح",
};

const STOP_WORDS = new Set([
  "عايز", "عاوز", "عايزه", "عاوزه", "عندك", "عندكم", "بكام", "كام", "سعر", "اسعار", "من", "في",
  "علي", "عن", "ايه", "هل", "لو", "ممكن", "محتاج", "محتاجه", "يا", "و", "او", "ده", "دي", "بس",
  "مع", "فيه", "فيها", "قولي", "بتبيع", "بتبيعوا", "ازيك", "مرحبا", "سلام", "ازاي", "اكون", "يكون",
  "price", "prices", "how", "much", "do", "you", "have", "the", "for", "with", "and", "or", "is",
  "are", "want", "need", "in", "on", "me", "my", "your", "what",
  "رخيص", "رخيصه", "غالي", "ارخص", "افضل", "احسن", "cheap", "cheapest", "best",
  // Authenticity words are answered by the store-wide line, never used to search
  // the catalogue: "اصلي" sits inside dozens of product names and would drag a
  // random row into a question that is not about that product at all.
  "اصلي", "اصليه", "اصلى", "كوبي", "كوبى", "تقليد", "مقلد", "اوريجنال", "هاي",
  "original", "fake", "genuine", "copy", "highcopy",
]);

/** Arabic spelling varies (hamza, taa marbuta, yaa). Fold it before matching. */
function normalizeArabic(word: string): string {
  return word
    .replace(/[\u064B-\u0652\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/[ىئ]/g, "ي")
    .replace(/[ؤ]/g, "و")
    .replace(/[ة]/g, "ه")
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

/** Words that name a shop section. They pick the category, not a search term. */
const CATEGORY_KEYWORDS: Record<string, string> = {
  "جراب": "mobile-cases", "جرابات": "mobile-cases", "كفر": "mobile-cases", "كفرز": "mobile-cases",
  "كفرات": "mobile-cases", "case": "mobile-cases", "cases": "mobile-cases", "cover": "mobile-cases",
  "bumper": "mobile-cases",
  "اسكرين": "screen-protectors", "اسكرينه": "screen-protectors", "سكرينه": "screen-protectors",
  "اسكرينات": "screen-protectors", "protector": "screen-protectors", "screen": "screen-protectors",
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
  "برو": "pro", "ماكس": "max", "بلس": "plus", "ميني": "mini", "الترا": "ultra", "لايت": "lite",
  "بلوتوث": "bluetooth", "لاسلكي": "wireless", "لاسلكيه": "wireless", "ايربود": "earbud",
  "ايربودز": "earbuds", "تاتش": "touch",
};

/* ------------------------------------------------------------------ *
 * Store facts. These mirror the wording the storefront itself uses.
 * ------------------------------------------------------------------ */

const RETURNS_ANSWER = `حقوقك عندنا حسب قانون حماية المستهلك المصري رقم 181 لسنة 2018:
• 14 يوم من يوم الاستلام: تستبدل المنتج أو ترجّعه وتاخد فلوسك، من غير ما تذكر أي سبب، ومن غير أي مصاريف عليك.
• 30 يوم من الاستلام: لو المنتج فيه عيب أو مش مطابق للمواصفات أو للغرض اللي اشتريته عشانه، تستبدله أو ترجّعه وتاخد فلوسك من غير أي تكلفة إضافية. بنستبدل أو بنرد المبلغ خلال أسبوع من ما تبلغنا، وبنرد الفلوس بنفس طريقة الدفع اللي دفعت بيها.

الاستثناءات اللي في القانون بس: المنتجات اللي طبيعتها أو خصائصها أو تغليفها تمنع استبدالها أو رجوعها، السلع الاستهلاكية سريعة التلف، لو المنتج مش بنفس الحالة اللي كان عليها وقت البيع بسبب منك، المنتجات اللي بتتصنع بمواصفات خاصة طلبتها وكانت مطابقة للمواصفات، الكتب والصحف والمجلات والبرامج المعلوماتية، وحالات تانية حددتها اللائحة التنفيذية زي الحلي والمجوهرات والملابس الداخلية وفساتين الزفاف لو اتشالت أغلفتها.
مفيش استثناءات تانية من عندنا.`;

const RETURNS_STEPS = `إزاي تبدأ الاستبدال أو الاسترجاع:
1. كلّمنا على واتساب ${WHATSAPP_DISPLAY} وقولنا رقم الطلب.
2. ابعت صورة للمنتج والعلبة زي ما وصلوك.
3. هنرد عليك، ونستبدل أو نرد المبلغ خلال أسبوع.
كل التفاصيل في صفحة الاستبدال والاسترجاع: ${RETURNS_PATH}`;

const WARRANTY_ANSWER = `الضمان عندنا:
• كل منتجات Mobile Magic أصلية وبتتفحص قبل الشحن.
• الاستبدال والاسترجاع حسب قانون حماية المستهلك: 14 يوم من غير سبب، و30 يوم لو فيه عيب أو المنتج غير مطابق (التفاصيل: ${RETURNS_PATH}).
• لو منتج معيّن مكتوب في وصفه مدة ضمان (زي 24 شهر لبعض الشواحن)، دي مدة خاصة بالمنتج وموجودة في صفحته.
مفيش مدة ضمان عامة بنعلنها غير اللي مكتوبة في وصف المنتج نفسه.`;

const PAYMENT_ANSWER = `الدفع عند الاستلام كاش فقط — مفيش دفع ببطاقة بنكية. بتدفع لمندوب الشحن لما الطلب يوصلك، والطلب بيتسجل من غير أي دفع أونلاين.`;

const ORDER_STEPS = `الطلب من المتجر بيتم كده:
1. اختار المنتج من صفحة المتجر وضيفه للسلة.
2. افتح صفحة إتمام الطلب، واكتب المحافظة والاسم ورقم الموبايل والعنوان.
3. راجع إجمالي المنتجات، وتكلفة الشحن بتظهر حسب المحافظة قبل تأكيد الطلب.
4. أكد الطلب، وهيظهرلك رقم الطلب، وتقدر تبعت تفاصيله على واتساب ${WHATSAPP_DISPLAY}.
الدفع عند الاستلام كاش.`;

const CONTACT_ANSWER = `رقم واتساب خدمة العملاء: ${WHATSAPP_DISPLAY}. تقدر تكلمنا عليه في أي وقت، وابعتلنا رقم الطلب لو عندك استفسار عن طلب.`;

const AUTHENTIC_ANSWER = `كل منتجات Mobile Magic أصلية وبتتفحص قبل الشحن. لو عندك شك في منتج وصلك، كلّمنا على واتساب ${WHATSAPP_DISPLAY} وهنراجعه معاك.`;

const NO_FREE_SHIPPING_ANSWER = `مفيش شحن مجاني في المتجر. الشحن بيتحدد حسب المحافظة بسعر شركة الشحن، وبيظهر في صفحة إتمام الطلب قبل تأكيد الطلب.`;

const SHIPPING_GENERAL_ANSWER = `الشحن بيتحدد حسب المحافظة بسعر شركة الشحن، وبيظهر في صفحة إتمام الطلب قبل تأكيد الطلب. قولّي محافظتك وأنا أقولك التكلفة ومدة التوصيل.`;

const UNKNOWN_ANSWER = `مش عارف الإجابة الأكيدة على السؤال ده، ومش هخمّن. كلّمنا على واتساب ${WHATSAPP_DISPLAY} وهنرد عليك بشكل دقيق.`;

/* ------------------------------------------------------------------ *
 * Keyword sets (already normalised: no hamza/taa marbuta/yaa variants)
 * ------------------------------------------------------------------ */

const SHIPPING_WORDS = [
  "شحن", "توصيل", "بتوصل", "يوصل", "توصلك", "تشحن", "تشحنوا", "الشحنات", "shipping", "delivery",
];
const FREE_WORDS = ["مجاني", "مجانا", "ببلاش", "فري", "free"];
const RETURN_WORDS = [
  "استرجاع", "ارجاع", "ترجيع", "استبدال", "استرداد", "ارجع", "ترجع", "ترجعه", "رجوع", "فلوس",
  "مبلغ", "refund", "return", "exchange",
];
const DEFECT_WORDS = ["عيب", "عيوب", "بايظ", "تالف", "مكسور", "مش شغال", "خربان", "مش مطابق"];
const WARRANTY_WORDS = ["ضمان", "ضمانه", "guarantee", "warranty"];
const CONTACT_WORDS = [
  "واتساب", "رقم", "تليفون", "تلفون", "اتصال", "تواصل", "كلمكم", "whatsapp", "phone", "contact",
];
const ORDER_WORDS = ["اطلب", "اشتري", "طلب", "اوردر", "سله", "order", "checkout", "احجز"];
const PAYMENT_WORDS = [
  "دفع", "فيزا", "كاش", "بطاقه", "بطاقة", "فودافون", "انستاباي", "instapay", "payment", "card",
  "فيزتي", "ماستر",
];
const AUTH_WORDS = ["اصلي", "كوبي", "تقليد", "مقلد", "original", "fake", "genuine"];
const COMPARE_WORDS = ["الفرق", "فرق", "مقارنه", "مقارنة", "compare", "vs", "افضل من", "احسن من"];
const DISCOUNT_WORDS = ["خصم", "خصومات", "تخفيض", "تخفيضات", "عروض", "عرض", "اوفر", "discount", "offer"];
const STEP_WORDS = ["ازاي", "طريقه", "طريقة", "ابدا", "ابدأ", "خطوات", "how"];
const FOREIGN_WORDS = [
  "سعوديه", "امارات", "كويت", "قطر", "بحرين", "عمان", "اردن", "سودان", "ليبيا",
  "تونس", "جزاير", "مغرب", "امريكا", "اوروبا", "تركيا", "دبي", "رياض", "جده", "خارج مصر",
];
const GREETING_WORDS = ["سلام", "مرحبا", "هاي", "اهلا", "السلام", "صباح", "مساء", "hello", "hi"];

function hasAny(norm: string, words: string[]): boolean {
  return words.some((word) => norm.includes(normalizeArabic(word)));
}

/** Split what the customer typed into searchable words. */
/** Drop the Arabic article and common prefixes so "الجرابات" searches as "جرابات". */
function stripPrefix(word: string): string {
  const stripped = word.replace(/^(?:وب|ول|لل|بال|كال|فال|ال)/, "");
  return stripped.length >= 2 ? stripped : word;
}

/** "لآيفون" is "آيفون" with the preposition glued on; resolve it once the word is known. */
function resolveWord(token: string): string {
  if (CATEGORY_KEYWORDS[token] || WORD_ALIASES[token]) return token;
  if (token.startsWith("ل") && token.length > 3) {
    const rest = token.slice(1);
    if (CATEGORY_KEYWORDS[rest] || WORD_ALIASES[rest]) return rest;
  }
  return token;
}

function tokenize(text: string): string[] {
  return normalizeArabic(text.toLowerCase())
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .split(" ")
    .filter((word) => word.length >= 2 && !STOP_WORDS.has(word))
    .map(stripPrefix)
    .map(resolveWord)
    .slice(0, 8);
}

/* ------------------------------------------------------------------ *
 * Database reads
 * ------------------------------------------------------------------ */

async function supabaseGet(path: string): Promise<unknown> {
  const response = await fetch(`${SUPABASE_URL}${path}`, {
    headers: {
      apikey: SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
    },
  });
  if (!response.ok) throw new Error(`supabase read failed: ${response.status}`);
  return await response.json();
}

let ratesCache: { at: number; rows: ShippingRateRow[] } | null = null;

/** The visitor's address, as the platform's proxy reports it. */
function clientIp(req: Request): string {
  const forwarded = (req.headers.get("x-forwarded-for") ?? "").split(",")[0]?.trim();
  return forwarded || req.headers.get("x-real-ip") || req.headers.get("cf-connecting-ip") || "";
}

/**
 * Counts one request against a bucket (see the request_limits migration).
 * Fails open: a broken limiter must not take the assistant down.
 */
async function withinRateLimit(
  bucket: string,
  subject: string,
  limit: number,
  windowSeconds: number,
): Promise<boolean> {
  try {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/rate_limit_hit`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        p_bucket: bucket,
        p_subject: subject,
        p_limit: limit,
        p_window_seconds: windowSeconds,
      }),
    });
    if (!response.ok) return true;
    return (await response.json()) !== false;
  } catch (error) {
    console.error("rate limit check failed:", error);
    return true;
  }
}

// One question is a sentence, not a page: the model is billed per token.
const MAX_MESSAGE = 500;
const CHAT_PER_10_MIN = 30;

async function loadShippingRates(): Promise<ShippingRateRow[]> {
  if (ratesCache && Date.now() - ratesCache.at < 60_000) return ratesCache.rows;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) return [];
  const params = new URLSearchParams();
  params.set("select", "governorate_id,name_ar,fee_egp,eta_text,is_active");
  params.set("order", "name_ar");
  const rows = (await supabaseGet(`/rest/v1/shipping_rates?${params.toString()}`)) as ShippingRateRow[];
  ratesCache = { at: Date.now(), rows };
  return rows;
}

async function queryProducts(
  keywords: string[],
  categorySlug: string | null,
): Promise<ProductRow[]> {
  const params = new URLSearchParams();
  params.set("select", "sku,category_slug,name_ar,brand,price_egp,compare_price_egp,stock,compatibility");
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
  return (await supabaseGet(`/rest/v1/products?${params.toString()}`)) as ProductRow[];
}

/** Phone makers, so a question can be tied to the handset the customer owns. */
const BRAND_TOKENS = new Set([
  "iphone", "ipad", "apple", "samsung", "xiaomi", "redmi", "poco", "oppo", "realme", "honor",
  "huawei", "vivo", "infinix", "tecno", "nokia", "motorola", "oneplus", "lenovo", "google", "pixel",
]);

/** Words that make a model name narrower than the one the customer asked for. */
const MODEL_QUALIFIERS = ["pro", "max", "plus", "mini", "ultra", "fe", "lite", "prime", "neo"];

/**
 * Is this word present as a word? Arabic needs the start-of-word test because
 * "سلكي" otherwise matches inside "لاسلكي", and a number has to end where the
 * customer's number ends so "15" does not match "15000".
 */
function hasWord(haystack: string, word: string): boolean {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const head = "(?:^|[^\\p{L}\\p{N}])";
  const tail = /^\d+$/.test(word) ? "(?![\\p{N}])" : "";
  return new RegExp(`${head}${escaped}${tail}`, "u").test(haystack);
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

  const norm = normalizeArabic(term.toLowerCase());
  const bounds = priceBounds(norm);
  const boundNumbers = new Set(
    [bounds.min, bounds.max].filter((value): value is number => typeof value === "number").map(String),
  );
  // The handset brand and any model or capacity number name what the customer is
  // asking about. A row that carries none of them is a different product, so it
  // is dropped as soon as one row does fit.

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
  // Nothing matched the words the customer used. The answer says so and shows
  // the section, rather than passing the section off as a match.

  const identity = keywords.filter((keyword) =>
    BRAND_TOKENS.has(keyword) || /\d/.test(keyword)
  ).filter((keyword) => !boundNumbers.has(keyword));
  const haystackOf = (row: ProductRow) =>
    `${row.name_ar ?? ""} ${row.brand ?? ""} ${row.compatibility ?? ""}`.toLowerCase();

  if (identity.length > 0) {
    const fitting = rows.filter((row) => identity.every((token) => hasWord(haystackOf(row), token)));
    if (fitting.length > 0) rows = fitting;
  }

  // A capacity or model number the customer typed ("20000", "313") matters more
  // than a shared section word, so it counts for more. A row whose compatibility
  // names the handset beats one that only mentions it in the title, and a row for
  // a narrower model (Pro, Max, Plus) comes last when the customer did not ask
  // for that variant.
  const askedQualifiers = MODEL_QUALIFIERS.filter((qualifier) =>
    keywords.includes(qualifier) || hasWord(norm, qualifier)
  );
  const score = (row: ProductRow) => {
    const haystack = haystackOf(row);
    const compatibility = (row.compatibility ?? "").toLowerCase();
    const words = keywords.reduce((total, keyword) => total + (hasWord(haystack, keyword) ? 1 : 0), 0);
    const digits = identity.reduce((total, token) => total + (/\d/.test(token) && hasWord(haystack, token) ? 4 : 0), 0);
    const fit = identity.reduce((total, token) => total + (hasWord(compatibility, token) ? 3 : 0), 0);
    // "آيفون 15 برو ماكس" asks for that variant: rows that name it come first,
    // and a narrower variant than the customer asked for comes last.
    const variant = askedQualifiers.length === 0
      ? (identity.length > 0 && MODEL_QUALIFIERS.some((q) => hasWord(haystack, q)) ? -2 : 0)
      : askedQualifiers.every((q) => hasWord(haystack, q))
        ? 3
        : askedQualifiers.some((q) => hasWord(haystack, q))
          ? 1
          : -2;
    return words + digits + fit + variant;
  };
  const ranked = rows.sort((a, b) => score(b) - score(a));
  // A question about a section ("اسكرينة") must not be answered with products
  // from another section, even when the words matched there.
  if (categorySlug) {
    const inSection = ranked.filter((row) => row.category_slug === categorySlug);
    if (inSection.length > 0) return inSection.slice(0, 15);
    return [];
  }
  return ranked.slice(0, 15);
}

/** Products that carry a compare price, i.e. the ones actually on offer. */
async function queryDiscounts(categorySlug: string | null): Promise<ProductRow[]> {
  const params = new URLSearchParams();
  params.set("select", "sku,category_slug,name_ar,brand,price_egp,compare_price_egp,stock,compatibility");
  params.set("is_active", "not.is.false");
  params.set("compare_price_egp", "not.is.null");
  if (categorySlug) params.set("category_slug", `eq.${categorySlug}`);
  params.set("order", "price_egp.asc");
  params.set("limit", "60");
  const rows = (await supabaseGet(`/rest/v1/products?${params.toString()}`)) as ProductRow[];
  return rows.filter((row) => row.price_egp && row.compare_price_egp && row.compare_price_egp > row.price_egp).slice(0, 15);
}

/** A product the customer named by its code (SKU). */
async function findProductByCode(norm: string): Promise<ProductRow | null> {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) return null;
  const candidates = norm.match(/[a-z0-9]{6,}/g) ?? [];
  for (const candidate of candidates) {
    const params = new URLSearchParams();
    params.set("select", "sku,category_slug,name_ar,brand,price_egp,compare_price_egp,stock,compatibility");
    params.set("sku", `eq.${candidate.toUpperCase()}`);
    params.set("limit", "1");
    const rows = (await supabaseGet(`/rest/v1/products?${params.toString()}`)) as ProductRow[];
    if (rows.length > 0) return rows[0];
    const params2 = new URLSearchParams();
    params2.set("select", "sku,category_slug,name_ar,brand,price_egp,compare_price_egp,stock,compatibility");
    params2.set("sku", `eq.${candidate}`);
    params2.set("limit", "1");
    const rows2 = (await supabaseGet(`/rest/v1/products?${params2.toString()}`)) as ProductRow[];
    if (rows2.length > 0) return rows2[0];
  }
  return null;
}

/* ------------------------------------------------------------------ *
 * Formatting
 * ------------------------------------------------------------------ */

function priceLabel(row: ProductRow): string {
  if (!row.price_egp || row.price_egp <= 0) return "السعر قيد التحديث";
  const base = `${row.price_egp} ج.م`;
  if (row.compare_price_egp && row.compare_price_egp > row.price_egp) {
    return `${base} (بدل ${row.compare_price_egp} ج.م)`;
  }
  return base;
}

function stockLabel(row: ProductRow): string {
  return row.stock && row.stock > 0 ? `متوفر (${row.stock} قطعة)` : "غير متوفر حالياً";
}

function productLine(row: ProductRow): string {
  const parts = [
    `• ${row.name_ar ?? row.sku}`,
    priceLabel(row),
    stockLabel(row),
    row.compatibility ? `متوافق مع: ${row.compatibility}` : null,
    `الكود: ${row.sku}`,
    `/product/${row.sku}`,
  ];
  return parts.filter(Boolean).join(" — ");
}

function productList(rows: ProductRow[], intro: string): string {
  const lines = rows.slice(0, 5).map(productLine).join("\n");
  return `${intro}\n${lines}\n\nلو محتاج تفاصيل أكتر أو تأكيد متاح، كلّمنا على واتساب ${WHATSAPP_DISPLAY}.`;
}

/* ------------------------------------------------------------------ *
 * Deterministic answers
 * ------------------------------------------------------------------ */

function detectGovernorate(norm: string, rates: ShippingRateRow[]): ShippingRateRow | null {
  let best: ShippingRateRow | null = null;
  let bestLength = 0;
  for (const rate of rates) {
    if (rate.is_active === false) continue;
    const name = normalizeArabic(rate.name_ar ?? "");
    const bare = name.replace(/^ال/, "");
    for (const candidate of new Set([name, bare])) {
      if (candidate.length >= 3 && norm.includes(candidate) && candidate.length > bestLength) {
        best = rate;
        bestLength = candidate.length;
      }
    }
  }
  return best;
}

/** "القاهرة" -> "للقاهرة", "كفر الشيخ" -> "لكفر الشيخ". */
function toGovernorate(name: string): string {
  return name.startsWith("ال") ? `لل${name.slice(2)}` : `ل${name}`;
}

function shippingAnswer(rate: ShippingRateRow): string {
  const name = rate.name_ar ?? rate.governorate_id;
  const place = toGovernorate(name);
  if (!rate.fee_egp || rate.fee_egp <= 0) {
    return `الشحن ${place} بيتأكد مع المتجر بعد الطلب، وبنكلمك على رقمك لتأكيده قبل الشحن.`;
  }
  const eta = rate.eta_text ? ` ومدة التوصيل ${rate.eta_text}` : "";
  return `الشحن ${place}: ${rate.fee_egp} جنيه${eta}. بيتحدد حسب المحافظة، وبيظهر في صفحة إتمام الطلب قبل تأكيد الطلب.`;
}

/** Max/min price the customer asked for, e.g. "تحت 500 جنيه". */
function priceBounds(norm: string): { min?: number; max?: number } {
  const numbers = (norm.match(/\d{2,6}/g) ?? []).map(Number).filter((n) => n > 0);
  if (numbers.length === 0) return {};
  const value = numbers[0];
  if (/(تحت|اقل من|اقل|في حدود|لغايه|لحد|حدود)/.test(norm)) return { max: value };
  if (/(فوق|اكتر من|اكثر من|اغلي من|يزيد عن)/.test(norm)) return { min: value };
  return {};
}

function applyPriceBounds(rows: ProductRow[], bounds: { min?: number; max?: number }): ProductRow[] {
  if (bounds.min === undefined && bounds.max === undefined) return rows;
  return rows.filter((row) => {
    const price = row.price_egp ?? 0;
    if (!price) return false;
    if (bounds.min !== undefined && price < bounds.min) return false;
    if (bounds.max !== undefined && price > bounds.max) return false;
    return true;
  });
}

interface DeterministicResult {
  reply: string;
  intent: string;
}

async function deterministicAnswer(term: string): Promise<DeterministicResult | null> {
  const norm = normalizeArabic(term.toLowerCase());
  const tokens = tokenize(term);
  const sectionSlug = tokens.map((token) => CATEGORY_KEYWORDS[token]).find(Boolean) ?? null;
  const hasCategoryWord = sectionSlug !== null ||
    hasAny(norm, ["جراب", "جرابات", "شاحن", "شواحن", "باور", "سماعه", "سماعات", "كابل", "اسكرين", "ساعه", "فلاشه"]);

  // A product the customer named by code.
  const codeProduct = await findProductByCode(norm);
  if (codeProduct) {
    return { intent: "product-code", reply: productList([codeProduct], "المنتج اللي طلبت كوده:") };
  }

  // Returns and refunds come before everything else: this is the wording that
  // has to match the storefront exactly.
  if (hasAny(norm, RETURN_WORDS) || hasAny(norm, DEFECT_WORDS)) {
    const wantsSteps = hasAny(norm, STEP_WORDS) || hasAny(norm, ["ابلغ", "ابلغكم", "اتصرف", "اعمل"]);
    return { intent: "returns", reply: wantsSteps ? `${RETURNS_STEPS}\n\n${RETURNS_ANSWER}` : RETURNS_ANSWER };
  }

  // Shipping: a named governorate decides the answer.
  let rates: ShippingRateRow[] = [];
  try {
    rates = await loadShippingRates();
  } catch (error) {
    console.error("shipping rates read failed:", error);
  }
  const governorate = detectGovernorate(norm, rates);
  const shippingIntent = hasAny(norm, SHIPPING_WORDS) && (!hasCategoryWord || governorate !== null);

  if (governorate && (shippingIntent || hasAny(norm, FREE_WORDS))) {
    if (hasAny(norm, FREE_WORDS)) {
      return { intent: "shipping-free", reply: `${NO_FREE_SHIPPING_ANSWER}\n\n${shippingAnswer(governorate)}` };
    }
    return { intent: "shipping-governorate", reply: shippingAnswer(governorate) };
  }
  if (shippingIntent && hasAny(norm, FREE_WORDS)) {
    return { intent: "shipping-free", reply: NO_FREE_SHIPPING_ANSWER };
  }
  if (shippingIntent) {
    if (hasAny(norm, FOREIGN_WORDS)) {
      return {
        intent: "shipping-abroad",
        reply: `الشحن عندنا داخل محافظات مصر بس، مفيش شحن خارج مصر. ${SHIPPING_GENERAL_ANSWER}`,
      };
    }
    return { intent: "shipping", reply: SHIPPING_GENERAL_ANSWER };
  }

  if (hasAny(norm, PAYMENT_WORDS)) {
    return { intent: "payment", reply: PAYMENT_ANSWER };
  }

  if (hasAny(norm, ORDER_WORDS) && (hasAny(norm, STEP_WORDS) || !hasCategoryWord)) {
    return { intent: "order-steps", reply: ORDER_STEPS };
  }

  if (hasAny(norm, AUTH_WORDS)) {
    return { intent: "authenticity", reply: AUTHENTIC_ANSWER };
  }

  if (hasAny(norm, WARRANTY_WORDS)) {
    return { intent: "warranty", reply: WARRANTY_ANSWER };
  }

  if (hasAny(norm, CONTACT_WORDS)) {
    return { intent: "contact", reply: CONTACT_ANSWER };
  }

  // "الكفر ده" / "الشاحن ده" points at a product we were never told about, so any
  // row we list would be a guess. Ask which product it is instead.
  const DEICTIC = /(^|\s)(ده|دي|ديه|هذا|هذه|دول)(\s|$)/;
  if (DEICTIC.test(norm) && !/\d/.test(norm) && !/[a-z]{3,}/.test(norm)) {
    return {
      intent: "clarify-product",
      reply: `محتاج أعرف تقصد أنهي منتج بالظبط 🙏 اكتبلي اسمه أو الكود اللي جنبه في المتجر، وأنا أقولك سعره ومتاح ولا لأ.\nولو مش عارف، كلّمنا على واتساب ${WHATSAPP_DISPLAY} وهنساعدك.`,
    };
  }

  // Product questions: price, stock, fit, discounts, comparisons.
  let rows: ProductRow[] = [];
  try {
    rows = await searchProducts(term);
  } catch (error) {
    console.error("catalog lookup failed:", error);
  }
  const bounds = priceBounds(norm);
  rows = applyPriceBounds(rows, bounds);

  // Comparisons and recommendations belong to the model; it gets the same
  // catalogue rows, and the fallback covers it if it cannot answer.
  if (hasAny(norm, COMPARE_WORDS)) return null;

  if (hasAny(norm, DISCOUNT_WORDS)) {
    let discounted: ProductRow[] = [];
    try {
      discounted = await queryDiscounts(sectionSlug);
    } catch (error) {
      console.error("discount lookup failed:", error);
    }
    if (discounted.length > 0) {
      return { intent: "discounts", reply: productList(discounted, "دي العروض المتاحة دلوقتي:") };
    }
    const where = sectionSlug ? `في ${CATEGORY_LABELS[sectionSlug] ?? "القسم ده"}` : "دلوقتي";
    return {
      intent: "discounts",
      reply: `مفيش خصومات مسجلة ${where} في الكتالوج دلوقتي. كلّمنا على واتساب ${WHATSAPP_DISPLAY} ونساعدك تلاقي أفضل سعر متاح.`,
    };
  }
  if (rows.length > 0) {
    const intro = bounds.max !== undefined
      ? `دي المتاح لحد ${bounds.max} جنيه:`
      : "دي أقرب المنتجات المتاحة في الكتالوج:";
    return { intent: "products", reply: productList(rows, intro) };
  }
  if (bounds.max !== undefined || bounds.min !== undefined) {
    return { intent: "products", reply: `مفيش منتجات في الكتالوج في حدود السعر دي دلوقتي. كلّمنا على واتساب ${WHATSAPP_DISPLAY} ونساعدك تلاقي بديل.` };
  }

  // A question about a section with nothing matching inside it.
  if (sectionSlug) {
    let sectionRows: ProductRow[] = [];
    try {
      sectionRows = await queryProducts([], sectionSlug);
    } catch (error) {
      console.error("section lookup failed:", error);
    }
    const label = CATEGORY_LABELS[sectionSlug] ?? "منتجات";
    const head = `مفيش ${label} مطابقة للسؤال ده في الكتالوج دلوقتي.`;
    if (sectionRows.length > 0) {
      return { intent: "section", reply: productList(sectionRows, `${head}\nودي ${label} المتاحة عندنا:`) };
    }
    return { intent: "section", reply: `${head} كلّمنا على واتساب ${WHATSAPP_DISPLAY} ونساعدك تلاقي بديل.` };
  }

  if (tokens.length === 0 && hasAny(norm, GREETING_WORDS)) {
    return {
      intent: "greeting",
      reply: `أهلاً بيك في Mobile Magic 👋\nأقدر أساعدك في: أسعار وتوافر المنتجات، الشحن لكل محافظة، الاستبدال والاسترجاع، طريقة الطلب، والدفع عند الاستلام.\nأو كلّمنا على واتساب ${WHATSAPP_DISPLAY}.`,
    };
  }

  return null;
}

/* ------------------------------------------------------------------ *
 * Model, for the open-ended remainder only
 * ------------------------------------------------------------------ */

const FACTS_BLOCK = `== حقائق المتجر (استخدمها حرفياً ومتخترعش غيرها) ==
- الدفع عند الاستلام كاش فقط، مفيش دفع ببطاقة.
- الشحن بيتحدد حسب المحافظة بسعر شركة الشحن، وبيظهر في صفحة إتمام الطلب قبل تأكيد الطلب. مفيش شحن مجاني.
- الاستبدال والاسترجاع: 14 يوم من الاستلام من غير سبب وبدون مصاريف، و30 يوم لو فيه عيب أو المنتج غير مطابق، مع استثناءات القانون. صفحة الاستبدال والاسترجاع: ${RETURNS_PATH}
- مدة التوصيل بتختلف حسب المحافظة وبتظهر مع تكلفة الشحن في صفحة إتمام الطلب.
- رقم واتساب خدمة العملاء: ${WHATSAPP_DISPLAY}
- الطلب: اختار المنتج، ضيفه للسلة، اكتب بيانات التوصيل في صفحة إتمام الطلب، وأكد الطلب.`;

const SYSTEM_PROMPT = (catalog: string) => `أنت مساعد متجر Mobile Magic - متجر إكسسوارات موبايلات في مصر.

${FACTS_BLOCK}

== منتجات مطابقة لسؤال العميل (مقروءة الآن من قاعدة بيانات المتجر) ==
${catalog || "لا توجد منتجات مطابقة لسؤال العميل."}

== تعليمات ==
- ساعد العميل باللهجة المصرية بشكل ودود ومختصر.
- استخدم الأسعار والتوافر المذكورة فوق فقط. لو مفيش منتجات مطابقة، متتكلمش عن أي منتج خالص.
- متذكرش منتج بالاسم إلا لو العميل سأل عن منتج أو قسم أو ماركة أو موديل موبايل.
- أي سؤال عن الشحن أو التوصيل أو الاستبدال أو الاسترجاع أو الضمان أو الدفع أو طريقة الطلب: استخدم حقائق المتجر فوق حرفياً. لو مش موجودة، قول إنك مش عارف الإجابة الأكيدة وانصحه يكلم واتساب ${WHATSAPP_DISPLAY}.
- ممنوع تأليف أي سياسة أو سعر أو مدة توصيل أو استثناء.`;

async function modelAnswer(
  messages: Array<{ role: string; content: string }>,
  catalog: string,
): Promise<string | null> {
  const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");
  if (!GEMINI_API_KEY) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
      {
        method: "POST",
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${GEMINI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gemini-flash-lite-latest",
          messages: [
            { role: "system", content: SYSTEM_PROMPT(catalog) },
            ...messages,
          ],
        }),
      },
    );
    if (!response.ok) {
      console.error("model call failed:", response.status);
      return null;
    }
    const data = await response.json();
    const reply = data?.choices?.[0]?.message?.content;
    return typeof reply === "string" && reply.trim() ? reply.trim() : null;
  } catch (error) {
    console.error("model call error:", error);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/* ------------------------------------------------------------------ *
 * Handler
 * ------------------------------------------------------------------ */

function lastUserMessage(messages: Array<{ role: string; content: string }>): string {
  const found = [...messages].reverse().find((message) => message.role === "user");
  return String(found?.content ?? "");
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { messages } = await req.json();
    const conversation = Array.isArray(messages) ? messages : [];

    // Anyone can call this endpoint; every question it cannot answer costs a
    // model call on the shop's key. Count the request first.
    if (!(await withinRateLimit("chat-ip-10m", clientIp(req), CHAT_PER_10_MIN, 600))) {
      return new Response(
        JSON.stringify({
          reply: "وصلتني أسئلة كتير من نفس الاتصال دلوقتي. جرّب تاني بعد شوية أو كلمنا على واتساب.",
          source: "rate_limited",
        }),
        { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    if (conversation.some((message: { content?: unknown }) =>
      String(message?.content ?? "").length > MAX_MESSAGE)) {
      return new Response(
        JSON.stringify({ reply: "السؤال طويل أوي، اختصره شوية وأنا أساعدك.", source: "too_long" }),
        { status: 413, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const term = lastUserMessage(conversation);

    // 1. Store facts and catalogue answers, with no model involved.
    const deterministic = await deterministicAnswer(term);
    if (deterministic) {
      return new Response(JSON.stringify({ reply: deterministic.reply, source: deterministic.intent }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 2. Open-ended questions: let the model talk, with the catalogue in front
    //    of it, and fall back to the catalogue plus WhatsApp if it cannot answer.
    let rows: ProductRow[] = [];
    try {
      rows = await searchProducts(term);
    } catch (error) {
      console.error("catalog lookup failed:", error);
    }
    const catalog = rows.slice(0, 8).map((row) => {
      return [
        `- ${row.name_ar ?? row.sku}`,
        row.brand ? `الماركة: ${row.brand}` : null,
        `السعر: ${priceLabel(row)}`,
        stockLabel(row),
        row.compatibility ? `متوافق مع: ${row.compatibility}` : null,
        `الكود: ${row.sku}`,
      ].filter(Boolean).join(" | ");
    }).join("\n");

    const modelReply = await modelAnswer(
      conversation.map((message: { role: string; content: string }) => ({
        role: message.role,
        content: String(message.content ?? ""),
      })),
      catalog,
    );

    if (modelReply) {
      return new Response(JSON.stringify({ reply: modelReply, source: "model" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const fallback = rows.length > 0
      ? productList(rows, "مش قادر أدخل في تفاصيل أكتر دلوقتي، بس دي أقرب حاجة عندنا:")
      : UNKNOWN_ANSWER;
    return new Response(JSON.stringify({ reply: fallback, source: "fallback" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("chat error:", error);
    return new Response(
      JSON.stringify({ reply: `حصلت مشكلة عندي دلوقتي. كلّمنا على واتساب ${WHATSAPP_DISPLAY} وهنساعدك على طول.` }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
