/**
 * Arabic counted nouns.
 *
 * Arabic does not use one plural form after a number: 1 takes a singular, 2
 * takes the dual, 3-10 take the plural, and 11 and up go back to a singular
 * accusative. Printing a bare number next to a plural ("14 أقسام") is the
 * classic mistake, so every count that reaches the screen goes through here.
 */
export type CountForms = { one: string; two: string; few: string; many: string };

export function countedNoun(count: number, forms: CountForms): string {
  const n = Math.trunc(Math.abs(count));
  if (!Number.isFinite(n)) return forms.many;
  if (n === 1) return forms.one;
  if (n === 2) return forms.two;
  if (n >= 3 && n <= 10) return `${n} ${forms.few}`;
  return `${n} ${forms.many}`;
}

export const PIECE_FORMS: CountForms = { one: "قطعة واحدة", two: "قطعتان", few: "قطع", many: "قطعة" };
export const SECTION_FORMS: CountForms = { one: "قسم واحد", two: "قسمان", few: "أقسام", many: "قسم" };
export const PRODUCT_FORMS: CountForms = { one: "منتج واحد", two: "منتجان", few: "منتجات", many: "منتج" };
