import type { Category, Product, ProductSort } from "@/types/catalog";
import { countedNoun, PIECE_FORMS } from "./arabic";
import { brandContradictsName } from "./brand";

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
  { id: "north-sinai", name: "شمال سيناء", deliveryEstimate: "3 - 5 أيام عمل" },
  { id: "south-sinai", name: "جنوب سيناء", deliveryEstimate: "3 - 5 أيام عمل" },
  { id: "new-valley", name: "الوادي الجديد", deliveryEstimate: "4 - 5 أيام عمل" },
];

export const SORT_OPTIONS: { value: ProductSort; label: string }[] = [
  { value: "featured", label: "الترتيب الافتراضي" },
  { value: "newest", label: "الأحدث" },
  { value: "price-asc", label: "السعر: من الأقل للأعلى" },
  { value: "price-desc", label: "السعر: من الأعلى للأقل" },
  { value: "name", label: "الاسم: أبجدي" },
];

/** Normalizes Arabic & English strings for case-insensitive, hamza-tolerant matching. */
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

export function categoryName(categories: Category[], slug: string): string {
  return categories.find((category) => category.id === slug)?.name ?? slug;
}

/** A product can only be ordered when it has a real price and stock. */
export function isPurchasable(product: Product): boolean {
  return product.price > 0 && product.stock > 0;
}

export function productPath(product: Pick<Product, "sku">): string {
  return `/product/${encodeURIComponent(product.sku)}`;
}

export interface ProductSpec {
  label: string;
  value: string;
}

/** Extracts only factual attributes stated in the product record. */
export function getProductSpecs(product: Product, categoryLabel: string): ProductSpec[] {
  const specs: ProductSpec[] = [
    { label: "كود المنتج", value: product.sku },
    { label: "الفئة", value: categoryLabel },
    {
      label: "التوفر في المخزن",
      value: product.stock > 0 ? `متوفر (${countedNoun(product.stock, PIECE_FORMS)})` : "غير متوفر حالياً",
    },
  ];

  // A product whose name already names its maker does not print a brand that
  // contradicts it; the row would only carry a false claim.
  if (product.brand && !brandContradictsName(product.name, product.brand)) {
    specs.splice(1, 0, { label: "الماركة", value: product.brand });
  }
  if (product.productType) specs.push({ label: "النوع", value: product.productType });
  if (product.compatibility) specs.push({ label: "التوافق", value: product.compatibility });

  const text = `${product.name} ${product.description}`;

  const wattage = text.match(/(\d+(?:\.\d+)?)\s*W/i);
  if (wattage) specs.push({ label: "قدرة الشحن", value: `${wattage[1]} واط` });

  const capacityMah = text.match(/(\d{4,5})\s*مللي أمبير/);
  if (capacityMah) specs.push({ label: "السعة", value: `${capacityMah[1]} مللي أمبير` });

  const storageGb = text.match(/(\d+)\s*(?:جيجا|جيجابايت)/);
  if (storageGb) specs.push({ label: "سعة التخزين", value: `${storageGb[1]} جيجابايت` });

  const lengthMatch = text.match(/(\d+(?:\.\d+)?)\s*متر/);
  if (lengthMatch) specs.push({ label: "الطول", value: `${lengthMatch[1]} متر` });

  if (/magsafe/i.test(text)) specs.push({ label: "دعم MagSafe", value: "نعم" });
  if (/\bgan\b/i.test(text)) specs.push({ label: "التقنية", value: "GaN للشحن السريع" });
  if (/9h/i.test(text)) specs.push({ label: "صلابة الزجاج", value: "9H ضد الخدوش" });

  return specs;
}

/**
 * Governorates the shop no longer offers but old orders still carry, so an
 * order placed before Sinai was split still shows where it went.
 */
const LEGACY_GOVERNORATE_NAMES: Record<string, string> = {
  sinai: "شمال وجنوب سيناء",
};

export function governorateName(id: string): string {
  const found = EGYPT_GOVERNORATES.find((governorate) => governorate.id === id);
  if (found) return found.name;
  return LEGACY_GOVERNORATE_NAMES[id] ?? id;
}

export interface ShippingRate {
  governorate_id: string;
  fee_egp: number | null;
  is_active: boolean;
}

export type ShippingQuote =
  /** The owner has priced this governorate. */
  | { status: "priced"; cost: number }
  /** No rate, or the owner switched it off: the shop confirms the fee with the customer. */
  | { status: "unpriced"; cost: null };

/**
 * The shipping price for a governorate comes from the rate table the owner
 * fills in. There is no fallback fee: an unpriced governorate is a real state
 * the customer is told about, never a silent zero and never a default amount.
 */
export function shippingForRate(rate: ShippingRate | undefined): ShippingQuote {
  if (!rate || !rate.is_active || rate.fee_egp === null || rate.fee_egp === undefined) {
    return { status: "unpriced", cost: null };
  }
  return { status: "priced", cost: rate.fee_egp };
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
