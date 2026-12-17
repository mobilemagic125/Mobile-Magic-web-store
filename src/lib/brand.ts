/**
 * The brand column carries two meanings in this catalogue: on accessories it is
 * who made the product, and on phone-specific parts it is which phone it fits.
 * Where a product name already names its maker (a Puloka case, a LITO screen
 * protector) and the brand names a different maker, printing the brand puts a
 * false claim in front of the customer. Those products simply do not print it.
 */
const PHONE_MAKERS = ["apple", "samsung", "huawei", "xiaomi", "oppo", "honor", "infinix", "realme"];

const OTHER_MAKERS = [
  "puloka", "lito", "anker", "soundcore", "baseus", "joyroom", "ldnio", "moxom", "ugreen",
  "spigen", "onemust", "yasbas", "panseh", "sparkberry", "celebrat", "daddu", "note face",
  "x-plus", "beats",
];

/** Model words that stand for a phone maker rather than a separate maker. */
const MAKER_ALIASES: Record<string, string[]> = {
  apple: ["iphone", "ipad", "airpods", "macbook", "apple watch"],
  samsung: ["galaxy"],
  xiaomi: ["redmi", "poco"],
};

function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function containsToken(list: string[], token: string): boolean {
  return list.some((word) => word === token || word.split(" ").every((part) => tokens(word).includes(part) && token === part));
}

/**
 * True when the name names a maker that the brand contradicts: the brand is one
 * maker and the name carries a different one. Both the brand and the named maker
 * must be recognised makers, so an unknown brand or a model word never hides it.
 */
export function brandContradictsName(name: string | null | undefined, brand: string | null | undefined): boolean {
  const brandKey = (brand ?? "").trim().toLowerCase();
  if (!brandKey) return false;
  const nameTokens = tokens(name ?? "");
  if (nameTokens.length === 0) return false;

  // Only accessory makers can contradict a brand this way. A phone maker named in
  // the text ("Oppo Realme", "Honor 50 / Huawei nova") is the phone the part fits,
  // not a competing manufacturer, so it never counts as a contradiction.
  const known = [...OTHER_MAKERS];
  const brandAliases = MAKER_ALIASES[brandKey] ?? [];
  const ownWords = new Set<string>([...brandKey.split(" "), ...brandAliases]);

  // A name that already carries the brand, or a model word that stands for it
  // ("Galaxy" for Samsung, "iPhone" for Apple), contradicts nothing: the page
  // is only wrong when the name never mentions the brand at all.
  const flatName = (name ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "");
  const flatBrand = brandKey.replace(/[^a-z0-9]/g, "");
  // The brand word on its own is not a contradiction ("Spark Berry" written as
  // one word). A phone maker named in the text is the phone it fits, which the
  // maker list below already excludes.
  if (flatBrand.length > 2 && flatName.includes(flatBrand) && !OTHER_MAKERS.some((m) => flatName.includes(m.replace(/[^a-z0-9]/g, "")) && m !== brandKey)) {
    return false;
  }

  const flatBrandKey = brandKey.replace(/[^a-z0-9]/g, "");
  return known.some((maker) => {
    const flatMaker = maker.replace(/[^a-z0-9]/g, "");
    if (flatMaker === flatBrandKey || ownWords.has(maker)) return false;
    return containsToken(nameTokens, maker) || flatName.includes(flatMaker);
  });
}
