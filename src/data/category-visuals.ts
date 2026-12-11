/**
 * Visual treatment for categories.
 *
 * Categories live in Supabase (slug + Arabic name + sort order). The artwork
 * and the one-line tagline stay in the bundle, keyed by slug, because they are
 * presentation assets rather than catalog data. Unknown slugs fall back to a
 * neutral placeholder and no tagline instead of guessing.
 */
import glitterCaseImg from "@/assets/products/glitter-case.png";
import powerbankImg from "@/assets/products/powerbank-lito.png";
import headphonesImg from "@/assets/products/headphones.png";
import cableImg from "@/assets/products/cable.png";
import screenProtectorImg from "@/assets/products/screen-protector.png";
import chargerImg from "@/assets/products/charger.png";
import sandiskFlashImg from "@/assets/products/sandisk-flash.png";
import handsfreeImg from "@/assets/products/handsfree.png";
import phoneHolderImg from "@/assets/products/phone-holder.png";
import cameraLensImg from "@/assets/products/camera-lens-protectors.png";
import holderStandImg from "@/assets/products/holders-stands.png";
import lightingImg from "@/assets/products/lighting-photo.png";
import watchImg from "@/assets/products/watches-accessories.png";
import miscAccessoryImg from "@/assets/products/accessories-other.png";
import repairToolsImg from "@/assets/products/repair-tools.png";

export interface CategoryVisual {
  image: string;
  tagline: string;
}

export const PLACEHOLDER_PRODUCT_IMAGE = "/placeholder.svg";

const VISUALS_BY_SLUG: Record<string, CategoryVisual> = {
  // The slugs the shop actually uses, keyed directly so a category never falls
  // back to a placeholder because its Arabic name happens to be spelled
  // differently from an old one.
  "camera-lens-protectors": { image: cameraLensImg, tagline: "حماية لعدسة الكاميرا" },
  "holders-stands": { image: holderStandImg, tagline: "حوامل وستاندات ثابتة" },
  "lighting-photo": { image: lightingImg, tagline: "إضاءة للتصوير والفيديو" },
  "watches-accessories": { image: watchImg, tagline: "ساعات ذكية وأحزمة" },
  "accessories-other": { image: miscAccessoryImg, tagline: "كل الإكسسوارات المتنوعة" },
  "repair-tools": { image: repairToolsImg, tagline: "أدوات التصليح والأغشية" },
  cases: { image: glitterCaseImg, tagline: "حماية وأناقة لكل الموبايلات" },
  powerbanks: { image: powerbankImg, tagline: "طاقة وشحن سريع طوال اليوم" },
  earbuds: { image: headphonesImg, tagline: "صوت نقي وعزل ضوضاء" },
  cables: { image: cableImg, tagline: "شحن سريع ونقل بيانات آمن" },
  screens: { image: screenProtectorImg, tagline: "زجاج مقوى 9H ضد الخدوش" },
  chargers: { image: chargerImg, tagline: "شحن فائق GaN و PD" },
  flashdrives: { image: sandiskFlashImg, tagline: "تخزين ونقل سريع USB-C" },
  handsfree: { image: handsfreeImg, tagline: "سماعات سلكية واضحة للمكالمات" },
  accessories: { image: phoneHolderImg, tagline: "حوامل وإكسسوارات عملية" },
};

/** Slug first, then the Arabic category name, then the placeholder. */
const VISUALS_BY_NAME: { match: string; visual: CategoryVisual }[] = [
  { match: "جراب", visual: VISUALS_BY_SLUG.cases },
  { match: "باور", visual: VISUALS_BY_SLUG.powerbanks },
  { match: "سماع", visual: VISUALS_BY_SLUG.earbuds },
  { match: "كابل", visual: VISUALS_BY_SLUG.cables },
  { match: "سكرين", visual: VISUALS_BY_SLUG.screens },
  { match: "شاحن", visual: VISUALS_BY_SLUG.chargers },
  { match: "فلاش", visual: VISUALS_BY_SLUG.flashdrives },
  { match: "هاند", visual: VISUALS_BY_SLUG.handsfree },
  { match: "اكسسوار", visual: VISUALS_BY_SLUG.accessories },
];

export function getCategoryVisual(slug: string, name = ""): CategoryVisual {
  const bySlug = VISUALS_BY_SLUG[slug];
  if (bySlug) return bySlug;

  const byName = VISUALS_BY_NAME.find((entry) => name.includes(entry.match));
  if (byName) return byName.visual;

  return { image: PLACEHOLDER_PRODUCT_IMAGE, tagline: "" };
}
