import { categories, products, type Product } from "@/data/products";

export function getSiteUrl(): string {
  const configured = (import.meta.env.VITE_SITE_URL as string | undefined)?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, "");
  }
  return "";
}

export const STORE_CONFIG = {
  brandName: "Mobile Magic",
  tagline: "كل اللي موبايلك محتاجه",
  whatsappNumber: "201001266115",
  whatsappDisplay: "0100 126 6115",
  freeShippingThreshold: 500,
  standardShippingFee: 50,
  currency: "ج.م",
  social: {
    facebook: "https://www.facebook.com/mobilemagic74",
    instagram:
      "https://www.instagram.com/mobile_magic00?utm_source=ig_web_button_share_sheet&igsh=ZDNlZDc0MzIxNw==",
    tiktok: "https://www.tiktok.com/@mobilemagic6?is_from_webapp=1&sender_device=pc",
  },
} as const;

export interface Governorate {
  id: string;
  name: string;
  deliveryEstimate: string;
}

export const EGYPT_GOVERNORATES: Governorate[] = [
  { id: "cairo", name: "القاهرة", deliveryEstimate: "24 - 48 ساعة" },
  { id: "giza", name: "الجيزة", deliveryEstimate: "24 - 48 ساعة" },
  { id: "alex", name: "الإسكندرية", deliveryEstimate: "2 - 3 أيام عمل" },
  { id: "qalyubia", name: "القليوبية", deliveryEstimate: "2 - 3 أيام عمل" },
  { id: "dakahlia", name: "الدقهلية", deliveryEstimate: "2 - 3 أيام عمل" },
  { id: "sharqia", name: "الشرقية", deliveryEstimate: "2 - 3 أيام عمل" },
  { id: "gharbia", name: "الغربية", deliveryEstimate: "2 - 3 أيام عمل" },
  { id: "monufia", name: "المنوفية", deliveryEstimate: "2 - 3 أيام عمل" },
  { id: "beheira", name: "البحيرة", deliveryEstimate: "2 - 3 أيام عمل" },
  { id: "kafr-el-sheikh", name: "كفر الشيخ", deliveryEstimate: "2 - 4 أيام عمل" },
  { id: "damietta", name: "دمياط", deliveryEstimate: "2 - 4 أيام عمل" },
  { id: "ismailia", name: "الإسماعيلية", deliveryEstimate: "2 - 4 أيام عمل" },
  { id: "port-said", name: "بورسعيد", deliveryEstimate: "2 - 4 أيام عمل" },
  { id: "suez", name: "السويس", deliveryEstimate: "2 - 4 أيام عمل" },
  { id: "fayoum", name: "الفيوم", deliveryEstimate: "3 - 4 أيام عمل" },
  { id: "beni-suef", name: "بني سويف", deliveryEstimate: "3 - 4 أيام عمل" },
  { id: "minya", name: "المنيا", deliveryEstimate: "3 - 4 أيام عمل" },
  { id: "asyut", name: "أسيوط", deliveryEstimate: "3 - 4 أيام عمل" },
  { id: "sohag", name: "سوهاج", deliveryEstimate: "3 - 5 أيام عمل" },
  { id: "qena", name: "قنا", deliveryEstimate: "3 - 5 أيام عمل" },
  { id: "luxor", name: "الأقصر", deliveryEstimate: "3 - 5 أيام عمل" },
  { id: "aswan", name: "أسوان", deliveryEstimate: "3 - 5 أيام عمل" },
  { id: "red-sea", name: "البحر الأحمر", deliveryEstimate: "3 - 5 أيام عمل" },
  { id: "matrouh", name: "مطروح", deliveryEstimate: "3 - 5 أيام عمل" },
  { id: "sinai", name: "شمال وجنوب سيناء", deliveryEstimate: "3 - 5 أيام عمل" },
  { id: "new-valley", name: "الوادي الجديد", deliveryEstimate: "4 - 5 أيام عمل" },
];

export type SortOption =
  | "featured"
  | "best-selling"
  | "highest-discount"
  | "price-asc"
  | "price-desc"
  | "top-rated";

export const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: "featured", label: "المميزة أولاً" },
  { value: "best-selling", label: "الأكثر مبيعاً" },
  { value: "highest-discount", label: "الأعلى خصماً" },
  { value: "price-asc", label: "السعر: من الأقل للأعلى" },
  { value: "price-desc", label: "السعر: من الأعلى للأقل" },
  { value: "top-rated", label: "الأعلى تقييماً" },
];

/** Normalizes Arabic & English strings for accurate case-insensitive & hamza-tolerant search */
export function normalizeSearchText(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[\u064B-\u0652]/g, "")
    .replace(/\s+/g, " ");
}

export function getCategoryName(categoryId: string): string {
  return categories.find((c) => c.id === categoryId)?.name ?? categoryId;
}

export function getCategoryCounts(): Record<string, number> {
  return products.reduce<Record<string, number>>((acc, product) => {
    acc[product.category] = (acc[product.category] || 0) + 1;
    return acc;
  }, {});
}

export function getAllBrands(): { name: string; count: number }[] {
  const counts = products.reduce<Record<string, number>>((acc, p) => {
    acc[p.brand] = (acc[p.brand] || 0) + 1;
    return acc;
  }, {});
  return Object.entries(counts)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export interface ProductFilterParams {
  category?: string;
  brands?: string[];
  searchQuery?: string;
  dealsOnly?: boolean;
  minPrice?: number | null;
  maxPrice?: number | null;
  wishlistOnly?: boolean;
  wishlistIds?: string[];
  sortBy?: SortOption;
}

export function filterAndSortProducts(
  list: Product[],
  params: ProductFilterParams,
): Product[] {
  let result = [...list];

  if (params.category && params.category !== "all") {
    result = result.filter((p) => p.category === params.category);
  }

  if (params.dealsOnly) {
    result = result.filter((p) => p.discount >= 25);
  }

  if (params.wishlistOnly) {
    const set = new Set(params.wishlistIds ?? []);
    result = result.filter((p) => set.has(p.id));
  }

  if (params.brands && params.brands.length > 0) {
    const brandSet = new Set(params.brands);
    result = result.filter((p) => brandSet.has(p.brand));
  }

  if (params.minPrice != null && !Number.isNaN(params.minPrice)) {
    result = result.filter((p) => p.price >= params.minPrice!);
  }

  if (params.maxPrice != null && !Number.isNaN(params.maxPrice)) {
    result = result.filter((p) => p.price <= params.maxPrice!);
  }

  if (params.searchQuery && params.searchQuery.trim()) {
    const tokens = normalizeSearchText(params.searchQuery).split(" ").filter(Boolean);
    result = result.filter((p) => {
      const haystack = normalizeSearchText(
        `${p.name} ${p.brand} ${getCategoryName(p.category)} ${p.description} ${p.features.join(" ")}`,
      );
      return tokens.every((t) => haystack.includes(t));
    });
  }

  const sortBy = params.sortBy ?? "featured";
  if (sortBy === "best-selling") {
    result.sort((a, b) => b.sold - a.sold);
  } else if (sortBy === "highest-discount") {
    result.sort((a, b) => b.discount - a.discount || b.sold - a.sold);
  } else if (sortBy === "price-asc") {
    result.sort((a, b) => a.price - b.price);
  } else if (sortBy === "price-desc") {
    result.sort((a, b) => b.price - a.price);
  } else if (sortBy === "top-rated") {
    result.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
  }

  return result;
}

export function getTopDeals(limit = 8): Product[] {
  return [...products]
    .filter((p) => p.discount >= 25)
    .sort((a, b) => b.discount - a.discount || b.sold - a.sold)
    .slice(0, limit);
}

export function getBestSellers(limit = 8, excludeIds: string[] = []): Product[] {
  const excluded = new Set(excludeIds);
  return [...products]
    .filter((p) => !excluded.has(p.id))
    .sort((a, b) => b.sold - a.sold)
    .slice(0, limit);
}

export interface ProductVariantGroup {
  label: string;
  options: { id: string; label: string; price: number; active: boolean }[];
}

interface VariantMatcher {
  prefix: string;
  groupLabel: string;
  extractLabel: (p: Product) => string;
}

const VARIANT_MATCHERS: VariantMatcher[] = [
  {
    prefix: "glitter-case-",
    groupLabel: "اختر موديل الموبايل",
    extractLabel: (p) => p.name.replace(/^جراب جليتر أنيق مع MagSafe لـ\s*/, ""),
  },
  {
    prefix: "candy-case-",
    groupLabel: "اختر موديل الموبايل",
    extractLabel: (p) =>
      p.name
        .replace(/^جراب سيليكون 3D كاندي لـ\s*/, "")
        .replace(/\s*-\s*حماية كاميرا$/, ""),
  },
  {
    prefix: "sandisk-",
    groupLabel: "اختر السعة التخزينية",
    extractLabel: (p) => {
      const m = p.name.match(/(\d+\s*جيجا)/);
      return m ? m[1] : p.name;
    },
  },
  {
    prefix: "lito-lp",
    groupLabel: "اختر السعة واللون",
    extractLabel: (p) => p.name.replace(/^باور بانك LITO\s*/, ""),
  },
  {
    prefix: "miniking-screen-",
    groupLabel: "اختر موديل الآيفون",
    extractLabel: (p) => p.name.replace(/^اسكرينة MINIKING زجاج HD لـ\s*/, ""),
  },
  {
    prefix: "ohhi-screen-",
    groupLabel: "اختر موديل الموبايل",
    extractLabel: (p) => p.name.replace(/^اسكرينة Ohhi (?:زجاج HD )?لـ\s*/, ""),
  },
  {
    prefix: "lito-lc",
    groupLabel: "اختر قدرة الشاحن",
    extractLabel: (p) => {
      const m = p.name.match(/(\d+W)/i);
      return m ? `${m[1]} (${p.price} ج.م)` : p.name;
    },
  },
  {
    prefix: "handsfree-lf",
    groupLabel: "اختر الموديل / المنفذ",
    extractLabel: (p) => p.name.replace(/^سماعة هاند فري LITO\s*/, ""),
  },
  {
    prefix: "lito-ld",
    groupLabel: "اختر نوع وطول الكابل",
    extractLabel: (p) => p.name.replace(/^كابل LITO\s*/, ""),
  },
  {
    prefix: "kaku-",
    groupLabel: "اختر موديل الكابل",
    extractLabel: (p) => p.name.replace(/^كابل KAKU\s*/, ""),
  },
];

export function getProductVariants(product: Product): ProductVariantGroup | null {
  const matcher = VARIANT_MATCHERS.find((m) => product.id.startsWith(m.prefix));
  if (!matcher) return null;

  const siblings = products.filter((p) => p.id.startsWith(matcher.prefix));
  if (siblings.length <= 1) return null;

  return {
    label: matcher.groupLabel,
    options: siblings.map((p) => ({
      id: p.id,
      label: matcher.extractLabel(p),
      price: p.price,
      active: p.id === product.id,
    })),
  };
}

export function getRelatedProducts(product: Product, limit = 4): Product[] {
  const complementaryMap: Record<string, string[]> = {
    cases: ["screens", "cables", "chargers"],
    screens: ["cases", "cables", "chargers"],
    powerbanks: ["cables", "chargers", "earbuds"],
    chargers: ["cables", "powerbanks"],
    cables: ["chargers", "powerbanks"],
    earbuds: ["powerbanks", "cases", "handsfree"],
    handsfree: ["earbuds", "cables"],
    flashdrives: ["cables", "accessories"],
    accessories: ["cases", "cables", "powerbanks"],
  };

  const matcher = VARIANT_MATCHERS.find((m) => product.id.startsWith(m.prefix));
  const sameCategory = products
    .filter(
      (p) =>
        p.id !== product.id &&
        p.category === product.category &&
        (!matcher || !p.id.startsWith(matcher.prefix)),
    )
    .sort((a, b) => b.sold - a.sold);

  const compCategories = complementaryMap[product.category] ?? [];
  const complementary = products
    .filter((p) => p.id !== product.id && compCategories.includes(p.category))
    .sort((a, b) => b.sold - a.sold);

  const combined: Product[] = [];
  const seen = new Set<string>([product.id]);

  for (const item of [...sameCategory.slice(0, 2), ...complementary, ...sameCategory]) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      combined.push(item);
    }
    if (combined.length >= limit) break;
  }

  return combined;
}

export interface ProductSpec {
  label: string;
  value: string;
}

/** Extracts only factual attributes explicitly stated in the product record */
export function getProductSpecs(product: Product): ProductSpec[] {
  const specs: ProductSpec[] = [
    { label: "الماركة", value: product.brand },
    { label: "الفئة", value: getCategoryName(product.category) },
    {
      label: "التوفر في المخزن",
      value: product.stock > 0 ? `متوفر (${product.stock} قطعة)` : "غير متوفر حالياً",
    },
  ];

  const text = `${product.name} ${product.features.join(" ")}`;

  const wattage = text.match(/(\d+(?:\.\d+)?)\s*W/i);
  if (wattage) specs.push({ label: "قدرة الشحن", value: `${wattage[1]} واط` });

  const capacityMah = text.match(/(\d{4,5})\s*مللي أمبير/);
  if (capacityMah) specs.push({ label: "السعة", value: `${capacityMah[1]} مللي أمبير` });

  const storageGb = text.match(/(\d+)\s*(?:جيجا|جيجابايت)/);
  if (storageGb) specs.push({ label: "سعة التخزين", value: `${storageGb[1]} جيجابايت` });

  const lengthMatch = text.match(/(\d+(?:\.\d+)?)\s*متر/);
  if (lengthMatch) specs.push({ label: "الطول", value: `${lengthMatch[1]} متر` });

  if (/magsafe/i.test(text)) specs.push({ label: "دعم MagSafe", value: "نعم" });
  if (/gan/i.test(text)) specs.push({ label: "التقنية", value: "GaN للشحن السريع" });
  if (/9h/i.test(text)) specs.push({ label: "صلابة الزجاج", value: "9H ضد الخدوش" });

  specs.push({ label: "الضمان", value: "ضمان استبدال حقيقي" });
  return specs;
}

export function calculateShipping(subtotal: number) {
  const isFree = subtotal >= STORE_CONFIG.freeShippingThreshold;
  const cost = subtotal === 0 || isFree ? 0 : STORE_CONFIG.standardShippingFee;
  const remainingForFree = Math.max(0, STORE_CONFIG.freeShippingThreshold - subtotal);
  const progressPercent = Math.min(
    100,
    Math.round((subtotal / STORE_CONFIG.freeShippingThreshold) * 100),
  );
  return { isFree, cost, remainingForFree, progressPercent };
}

export function isValidEgyptPhone(phone: string): boolean {
  const digits = phone.replace(/[\s\-()]/g, "").replace(/^\+?2/, "");
  return /^01[0125]\d{8}$/.test(digits);
}

export function buildWhatsAppUrl(message?: string): string {
  const base = `https://wa.me/${STORE_CONFIG.whatsappNumber}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export function formatPrice(amount: number): string {
  return `${amount.toLocaleString("en-US")} ${STORE_CONFIG.currency}`;
}
