/**
 * The catalogue stores the handsets a product fits in `compatibility`
 * ("iPhone 15 Pro", "Samsung A54 5G", "Oppo Reno 5 / Reno 6"). This turns those
 * strings into a list a shopper can pick from: brand first, then the model as
 * the shop spells it, so the filter matches the stored value exactly.
 */

export interface PhoneBrand {
  key: string;
  label: string;
  /** Order the brands appear in; the phone brands people buy first. */
  rank: number;
}

export interface PhoneModel {
  /** The stored `compatibility` value, used as the filter value. */
  value: string;
  /** What the shopper sees: the value with the brand taken off the front. */
  label: string;
  brand: string;
}

const BRANDS: Array<{ key: string; label: string; rank: number; test: RegExp }> = [
  { key: "apple", label: "آيفون", rank: 1, test: /^(iphone|ip ?hone|ip\d|\d{1,2} pro|ip\b)/i },
  { key: "samsung", label: "سامسونج", rank: 2, test: /^(samsung|galaxy|sm-)/i },
  { key: "xiaomi", label: "شاومي وريد مي", rank: 3, test: /^(xiaomi|redmi|poco|mi )/i },
  { key: "oppo", label: "أوبو", rank: 4, test: /^(oppo|reno|a\d{1,2}\b)/i },
  { key: "honor", label: "هونر", rank: 5, test: /^(honor|hONOR)/i },
  { key: "realme", label: "ريلمي", rank: 6, test: /^(realme)/i },
  { key: "infinix", label: "إنفينكس", rank: 7, test: /^(infinix)/i },
  { key: "tecno", label: "تكنو", rank: 8, test: /^(tecno)/i },
  { key: "vivo", label: "فيفو", rank: 9, test: /^(vivo)/i },
  { key: "huawei", label: "هواوي", rank: 10, test: /^(huawei)/i },
  { key: "oneplus", label: "ون بلس", rank: 11, test: /^(oneplus|one plus)/i },
  { key: "nokia", label: "نوكيا", rank: 12, test: /^(nokia)/i },
  { key: "airpods", label: "إيربودز", rank: 13, test: /^(airpods|airpods pro|airpods \d)/i },
  { key: "watch", label: "ساعات أبل", rank: 14, test: /^(apple watch)/i },
];

const OTHER: PhoneBrand = { key: "other", label: "موديلات تانية", rank: 99 };

export function brandOf(value: string): PhoneBrand {
  const text = value.trim();
  const found = BRANDS.find((brand) => brand.test.test(text));
  return found ?? OTHER;
}

/** "iPhone 15 Pro" under آيفون reads as "15 Pro". */
function labelOf(value: string, brand: PhoneBrand): string {
  const text = value.trim();
  if (brand.key === "apple") return text.replace(/^iphone\s*/i, "").trim() || text;
  if (brand.key === "samsung") return text.replace(/^samsung\s*/i, "").trim() || text;
  if (brand.key === "xiaomi") return text.replace(/^xiaomi\s*/i, "").trim() || text;
  if (brand.key === "watch") return text.replace(/^apple watch\s*/i, "").trim() || text;
  return text;
}

export interface PhoneModelIndex {
  brands: Array<PhoneBrand & { count: number }>;
  models: PhoneModel[];
}

/** Group the stored compatibility values into brands and their models. */
export function buildPhoneModelIndex(values: string[]): PhoneModelIndex {
  const seen = new Set<string>();
  const models: PhoneModel[] = [];
  const counts = new Map<string, number>();

  for (const raw of values) {
    const value = raw.trim();
    if (!value) continue;
    const key = value.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const brand = brandOf(value);
    counts.set(brand.key, (counts.get(brand.key) ?? 0) + 1);
    models.push({ value, label: labelOf(value, brand), brand: brand.key });
  }

  models.sort((a, b) => {
    const brandA = BRANDS.find((brand) => brand.key === a.brand)?.rank ?? OTHER.rank;
    const brandB = BRANDS.find((brand) => brand.key === b.brand)?.rank ?? OTHER.rank;
    if (brandA !== brandB) return brandA - brandB;
    return a.label.localeCompare(b.label, "ar", { numeric: true });
  });

  const brands = [...BRANDS, OTHER]
    .filter((brand) => (counts.get(brand.key) ?? 0) > 0)
    .map((brand) => ({ ...brand, count: counts.get(brand.key) ?? 0 }))
    .sort((a, b) => a.rank - b.rank);

  return { brands, models };
}
