/**
 * Storefront search.
 *
 * The real matching runs in Postgres (`public.search_products`): it splits the
 * query into words, folds Arabic spellings (أ/ا، ة/ه، ى/ي، Arabic-Indic
 * digits), expands the words people use for the same thing (جراب / كفر /
 * cover / case) and ranks a product by where each word was found. See
 * `supabase/migrations/20261217020000_storefront_search.sql`.
 *
 * This file holds the small part the browser still needs: splitting a query
 * into the words the shop filters on when that database function is not there
 * (an older database, or a failed call). Every word has to match, which is
 * what makes "جراب iphone 15" work where the single-string match returned
 * nothing.
 */

/** Columns a search word is looked for in, best first. */
export const SEARCH_COLUMNS = ["name_ar", "brand", "compatibility", "product_type", "sku"];

/** Columns used when one of the above is not a plain text column. */
export const SEARCH_FALLBACK_COLUMNS = ["name_ar", "brand", "sku"];

const MAX_TOKENS = 6;

/**
 * Words that only glue a query together. Dropping them keeps "جراب في ايفون"
 * and "جراب ايفون" the same search.
 */
const STOP_WORDS = new Set(["في", "من", "على", "علي", "مع", "او", "و", "ال", "the", "for", "and", "to"]);

/**
 * The words of a query, without the glue. Punctuation is dropped rather than
 * kept, because PostgREST builds `or=(...)` filters from a comma separated
 * list and a stray comma would break the filter.
 */
export function searchTokens(query: string): string[] {
  return (query ?? "")
    .split(/\s+/)
    .map((word) => word.replace(/[,()*\\%_"']/g, "").trim())
    .filter((word) => word.length > 0 && !STOP_WORDS.has(word.toLowerCase()))
    .slice(0, MAX_TOKENS);
}

/**
 * One word as a PostgREST `or` filter across every searched column, e.g.
 * `name_ar.ilike.%جراب%,brand.ilike.%جراب%,...`.
 */
export function buildTokenFilter(token: string, columns: string[] = SEARCH_COLUMNS): string {
  const pattern = `%${token}%`;
  return columns.map((column) => `${column}.ilike.${pattern}`).join(",");
}

/**
 * What the shop says when a search comes back empty.
 *
 * A customer who mistypes gets nothing, and the old screen told him his
 * "filters" matched nothing even though he never opened a filter: it blamed the
 * wrong thing and never showed the word he typed. Saying the word back, and
 * naming what to try instead, is the difference between a dead end and a
 * second attempt.
 */
export function emptyResultsCopy(options: { query?: string | null; hasFilters?: boolean }): {
  title: string;
  hint: string;
  action: string;
} {
  const query = (options.query ?? "").trim();
  if (query) {
    return {
      title: `مفيش نتائج لـ«${query}»`,
      hint: "جرّب كلمة أقصر، أو اسم الماركة، أو كود المنتج. مثال: «جراب»، «باور بانك»، «LITO».",
      action: "امسح البحث وشوف كل المنتجات",
    };
  }
  if (options.hasFilters) {
    return {
      title: "مفيش منتجات مطابقة للفلاتر الحالية",
      hint: 'جرّب تقليل الفلاتر أو البحث بكلمة مختلفة مثل "iPhone" أو "باور بانك" أو "LITO".',
      action: "عرض جميع المنتجات",
    };
  }
  return {
    title: "مفيش منتجات معروضة دلوقتي",
    hint: "الكتالوج بيتحدث باستمرار، جرّب تاني بعد شوية أو كلّمنا على واتساب.",
    action: "عرض جميع المنتجات",
  };
}
