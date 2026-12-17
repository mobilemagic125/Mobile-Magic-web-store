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
  /** Soft gradient the category tile is tinted with. */
  tint: string;
}

const DEFAULT_TINT = "from-slate-500/10 to-slate-400/10 border-slate-200/70";

export const PLACEHOLDER_PRODUCT_IMAGE = "/placeholder.svg";

const VISUALS_BY_SLUG: Record<string, CategoryVisual> = {
  // The slugs the shop actually uses, keyed directly so a category never falls
  // back to a placeholder because its Arabic name happens to be spelled
  // differently from an old one.
  "camera-lens-protectors": { image: cameraLensImg, tagline: "حماية لعدسة الكاميرا", tint: "from-sky-500/10 to-blue-400/10 border-sky-200/70" },
  "holders-stands": { image: holderStandImg, tagline: "حوامل وستاندات ثابتة", tint: "from-teal-500/10 to-cyan-400/10 border-teal-200/70" },
  "lighting-photo": { image: lightingImg, tagline: "إضاءة للتصوير والفيديو", tint: "from-amber-500/10 to-yellow-400/10 border-amber-200/70" },
  "watches-accessories": { image: watchImg, tagline: "ساعات ذكية وأحزمة", tint: "from-slate-500/10 to-sky-400/10 border-slate-200/70" },
  "accessories-other": { image: miscAccessoryImg, tagline: "كل الإكسسوارات المتنوعة", tint: "from-fuchsia-500/10 to-pink-400/10 border-fuchsia-200/70" },
  "repair-tools": { image: repairToolsImg, tagline: "أدوات التصليح والأغشية", tint: "from-slate-500/10 to-zinc-400/10 border-slate-200/70" },
  cases: { image: glitterCaseImg, tagline: "حماية وأناقة لكل الموبايلات", tint: "from-indigo-500/10 to-sky-400/10 border-indigo-200/70" },
  powerbanks: { image: powerbankImg, tagline: "طاقة وشحن سريع طوال اليوم", tint: "from-emerald-500/10 to-teal-400/10 border-emerald-200/70" },
  earbuds: { image: headphonesImg, tagline: "صوت نقي وعزل ضوضاء", tint: "from-violet-500/10 to-indigo-400/10 border-violet-200/70" },
  cables: { image: cableImg, tagline: "شحن سريع ونقل بيانات آمن", tint: "from-blue-500/10 to-cyan-400/10 border-blue-200/70" },
  screens: { image: screenProtectorImg, tagline: "زجاج مقوى 9H ضد الخدوش", tint: "from-cyan-500/10 to-emerald-400/10 border-cyan-200/70" },
  chargers: { image: chargerImg, tagline: "شحن فائق GaN و PD", tint: "from-amber-500/10 to-orange-400/10 border-amber-200/70" },
  flashdrives: { image: sandiskFlashImg, tagline: "تخزين ونقل سريع USB-C", tint: "from-rose-500/10 to-orange-400/10 border-rose-200/70" },
  handsfree: { image: handsfreeImg, tagline: "سماعات سلكية واضحة للمكالمات", tint: "from-violet-500/10 to-fuchsia-400/10 border-violet-200/70" },
  accessories: { image: phoneHolderImg, tagline: "حوامل وإكسسوارات عملية", tint: "from-teal-500/10 to-sky-400/10 border-teal-200/70" },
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

  return { image: PLACEHOLDER_PRODUCT_IMAGE, tagline: "", tint: DEFAULT_TINT };
}
