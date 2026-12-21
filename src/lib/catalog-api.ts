/**
 * Catalog data layer.
 *
 * Every product and category the storefront shows comes from Supabase through
 * the functions in this file. Nothing here loads the whole catalog: the shop
 * list is paginated, facets and counts are their own small queries, and the
 * homepage sections ask for a bounded number of rows.
 */
import {
  isSupabaseConfigured,
  supabase,
  SUPABASE_CONFIG_ERROR,
} from "@/integrations/supabase/client";
import {
  buildProductImages,
  mapCategoryRow,
  mapProductRow,
  sanitizeSearchTerm,
  toNumber,
  toText,
} from "@/lib/catalog-mappers";
import {
  buildTokenFilter,
  SEARCH_COLUMNS,
  SEARCH_FALLBACK_COLUMNS,
  searchTokens,
} from "@/lib/search";
import type {
  Category,
  CategoryRow,
  Product,
  ProductPageResult,
  ProductQuery,
  ProductRow,
  ProductSort,
} from "@/types/catalog";

export class CatalogError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CatalogError";
  }
}

function ensureConfigured() {
  if (!isSupabaseConfigured) throw new CatalogError(SUPABASE_CONFIG_ERROR);
}

export { mapCategoryRow, mapProductRow, sanitizeSearchTerm } from "@/lib/catalog-mappers";

function friendlyError(message: string): string {
  const text = message.toLowerCase();
  if (text.includes("failed to fetch") || text.includes("networkerror")) {
    return "تعذر الوصول لقاعدة البيانات. تأكد من اتصال الإنترنت وحاول مرة أخرى.";
  }
  if (text.includes("jwt") || text.includes("apikey") || text.includes("invalid api key")) {
    return "مفتاح قاعدة البيانات غير صحيح. راجع VITE_SUPABASE_PUBLISHABLE_KEY في ملف .env.";
  }
  return `تعذر تحميل بيانات المتجر: ${message}`;
}

function buildProductSelect() {
  // The gallery rides along with the row so a product whose main image is empty
  // can still show its first gallery photo instead of a grey box.
  return supabase.from("products").select("*, product_images(url, sort_order)", { count: "exact" });
}

type ProductSelect = ReturnType<typeof buildProductSelect>;

/**
 * First gallery photo per product, for the cards whose main image is empty.
 * One lookup for the products that need it; nothing about the product row
 * changes, so a product with no photo anywhere keeps its current behaviour.
 */
async function fetchGalleryCovers(skus: string[]): Promise<Record<string, string>> {
  const wanted = skus.filter((sku) => sku.length > 0).slice(0, 100);
  if (wanted.length === 0) return {};

  const { data, error } = await supabase
    .from("product_images")
    .select("url, sort_order, products!inner(sku)")
    .filter("products.sku", "in", `(${wanted.join(",")})`)
    .order("sort_order", { ascending: true });

  if (error) return {};

  const covers: Record<string, string> = {};
  for (const row of data ?? []) {
    const entry = row as {
      url?: string | null;
      products?: { sku?: string | null } | null;
    };
    const sku = entry.products?.sku ?? "";
    const url = entry.url ?? "";
    if (sku && url && !covers[sku]) covers[sku] = url;
  }
  return covers;
}

function applySort(builder: ProductSelect, sort: ProductSort): ProductSelect {
  switch (sort) {
    case "price-asc":
      return builder
        .order("price_egp", { ascending: true, nullsFirst: false })
        .order("sku", { ascending: true });
    case "price-desc":
      return builder
        .order("price_egp", { ascending: false, nullsFirst: false })
        .order("sku", { ascending: true });
    case "name":
      return builder.order("name_ar", { ascending: true }).order("sku", { ascending: true });
    case "newest":
      // The product's own created date, newest first, with the SKU as a
      // tiebreaker so paging stays stable.
      return builder
        .order("created_at", { ascending: false, nullsFirst: false })
        .order("sku", { ascending: false });
    case "featured":
    default:
      // A stable total order keeps pagination from repeating or skipping rows.
      return builder.order("sku", { ascending: true });
  }
}

export const MAX_PAGE_SIZE = 48;

export async function fetchProducts(query: ProductQuery): Promise<ProductPageResult> {
  ensureConfigured();

  const page = Math.max(0, Math.trunc(query.page));
  const pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, Math.trunc(query.pageSize)));
  const from = page * pageSize;
  const to = from + pageSize - 1;

  if (query.skus && query.skus.length === 0) {
    return { items: [], total: 0, hasMore: false, page };
  }

  const term = (query.search ?? "").trim();

  // A search goes to Postgres, which splits it into words and folds Arabic
  // spellings. Only if the database cannot answer does the browser filter.
  // With a handset chosen the query stays here, so the model narrows the same
  // request instead of being dropped by the search function.
  if (term && !query.model && query.sort !== "newest") {
    const searched = await searchProducts(query, term);
    if (searched) return searched;
  }

  let builder = buildProductSelect().not("is_active", "is", false);

  if (query.category) builder = builder.eq("category_slug", query.category);
  if (query.model) builder = builder.ilike("compatibility", `%${query.model}%`);
  if (query.dealsOnly) builder = builder.not("compare_price_egp", "is", null);
  if (typeof query.minPrice === "number" && Number.isFinite(query.minPrice)) {
    builder = builder.gte("price_egp", query.minPrice);
  }
  if (typeof query.maxPrice === "number" && Number.isFinite(query.maxPrice)) {
    builder = builder.lte("price_egp", query.maxPrice);
  }
  if (query.skus && query.skus.length > 0) {
    builder = builder.in("sku", query.skus.slice(0, 200));
  }

  // Every word has to match, so "جراب iphone 15" narrows instead of failing.
  const tokens = term ? searchTokens(term) : [];
  const withTerm = (target: ProductSelect, columns: string[]): ProductSelect => {
    let next = target;
    for (const token of tokens) next = next.or(buildTokenFilter(token, columns));
    return next;
  };

  let response = await applySort(withTerm(builder, SEARCH_COLUMNS), query.sort ?? "featured").range(
    from,
    to,
  );

  // If one of the optional columns is not a plain text column, the combined
  // filter is rejected. Fall back to the core columns instead of losing search.
  if (response.error && tokens.length > 0) {
    response = await applySort(
      withTerm(builder, SEARCH_FALLBACK_COLUMNS),
      query.sort ?? "featured",
    ).range(from, to);
  }

  const { data, error, count } = response;
  if (error) throw new CatalogError(friendlyError(error.message));

  const items = (data ?? []).map((row) => mapProductRow(row as unknown as ProductRow));
  const total = typeof count === "number" ? count : null;
  const hasMore = total !== null ? from + items.length < total : items.length === pageSize;

  return { items, total, hasMore, page };
}

interface SearchRpcPayload {
  total?: number | null;
  items?: ProductRow[] | null;
}

function finiteOrNull(value: number | null | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** True when the database does not have the function this build expects yet. */
function isMissingFunction(message: string): boolean {
  const text = (message ?? "").toLowerCase();
  return (
    text.includes("pgrst202") ||
    text.includes("could not find the function") ||
    text.includes("does not exist")
  );
}

/**
 * Search in Postgres: word by word, Arabic-folded, synonym-aware, ranked by
 * where each word was found. Returns null when the database has no such
 * function, so the caller can still filter the query in the browser.
 */
async function searchProducts(
  query: ProductQuery,
  term: string,
): Promise<ProductPageResult | null> {
  const page = Math.max(0, Math.trunc(query.page));
  const pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, Math.trunc(query.pageSize)));

  const { data, error } = await supabase.rpc("search_products", {
    p_query: term,
    p_category: query.category ?? null,
    p_deals_only: Boolean(query.dealsOnly),
    p_min_price: finiteOrNull(query.minPrice),
    p_max_price: finiteOrNull(query.maxPrice),
    p_sort: query.sort ?? "relevance",
    p_limit: pageSize,
    p_offset: page * pageSize,
  });

  if (error) {
    if (isMissingFunction(error.message)) return null;
    throw new CatalogError(friendlyError(error.message));
  }

  const payload = (data ?? {}) as SearchRpcPayload;
  const items = (payload.items ?? []).map((row) => mapProductRow(row as unknown as ProductRow));

  // The search function returns product rows only, so a card whose main image
  // is empty gets its first gallery photo here.
  const covers = await fetchGalleryCovers(
    (payload.items ?? [])
      .filter((row) => !row?.image_url)
      .map((row) => row?.sku ?? "")
      .filter((sku) => sku.length > 0),
  );
  const shown = items.map((item) => {
    const cover = covers[item.sku];
    return cover ? { ...item, image: cover, images: [cover] } : item;
  });
  const total = typeof payload.total === "number" ? payload.total : null;
  const hasMore =
    total !== null ? page * pageSize + shown.length < total : shown.length === pageSize;

  return { items: shown, total, hasMore, page };
}

/** What a home-page row is ranked by, so the page can label it honestly. */
export type HomeRowBasis = "sales" | "picks" | "newest";

export interface HomeProductRow {
  basis: HomeRowBasis;
  items: Product[];
}

interface HomeRowPayload {
  basis?: string | null;
  items?: ProductRow[] | null;
}

function toHomeRow(payload: unknown, fallbackBasis: HomeRowBasis): HomeProductRow {
  const raw = (payload ?? {}) as HomeRowPayload;
  const basis =
    raw.basis === "sales" || raw.basis === "picks" || raw.basis === "newest"
      ? raw.basis
      : fallbackBasis;
  return { basis, items: (raw.items ?? []).map((row) => mapProductRow(row as ProductRow)) };
}

/**
 * Used only against a database without the bestsellers function: read a
 * bounded pool of photographed products and keep the first of each category,
 * which is the same fallback the database itself uses when nothing has sold.
 */
async function pickOnePerCategory(limit: number): Promise<Product[]> {
  const { data, error } = await supabase
    .from("products")
    .select("*")
    .not("is_active", "is", false)
    .not("image_url", "is", null)
    .gt("price_egp", 0)
    .gt("stock", 0)
    .order("price_egp", { ascending: false })
    .limit(200);

  if (error) return [];

  const seen = new Set<string>();
  const picks: Product[] = [];
  for (const row of data ?? []) {
    const product = mapProductRow(row as ProductRow);
    if (seen.has(product.category)) continue;
    seen.add(product.category);
    picks.push(product);
    if (picks.length >= limit) break;
  }
  return picks;
}

/**
 * The home page's bestseller row. Ranked by units actually sold; while the
 * shop has no sales the database sends one pick per category and says so
 * through `basis`, so the page never claims a ranking it cannot back.
 */
export async function fetchBestsellers(limit = 8): Promise<HomeProductRow> {
  ensureConfigured();
  const { data, error } = await supabase.rpc("home_bestsellers", { p_limit: limit });
  if (!error) return toHomeRow(data, "sales");
  if (!isMissingFunction(error.message)) throw new CatalogError(friendlyError(error.message));
  return { basis: "picks", items: await pickOnePerCategory(limit) };
}

/** The home page's new-arrivals row, newest product first. */
export async function fetchNewArrivals(limit = 8): Promise<HomeProductRow> {
  ensureConfigured();
  const { data, error } = await supabase.rpc("home_new_arrivals", { p_limit: limit });
  if (!error) return toHomeRow(data, "newest");
  if (!isMissingFunction(error.message)) throw new CatalogError(friendlyError(error.message));

  const fallback = await supabase
    .from("products")
    .select("*")
    .not("is_active", "is", false)
    .not("image_url", "is", null)
    .gt("price_egp", 0)
    .gt("stock", 0)
    .order("created_at", { ascending: false })
    .order("sku", { ascending: false })
    .limit(limit);

  if (fallback.error) return { basis: "newest", items: [] };
  return {
    basis: "newest",
    items: (fallback.data ?? []).map((row) => mapProductRow(row as ProductRow)),
  };
}

export async function fetchProductBySku(sku: string): Promise<Product | null> {
  ensureConfigured();
  const clean = (sku ?? "").trim();
  if (!clean) return null;

  const { data, error } = await supabase
    .from("products")
    .select("*, product_images(url, sort_order)")
    .eq("sku", clean)
    .maybeSingle();
  if (error) throw new CatalogError(friendlyError(error.message));
  return data ? mapProductRow(data as unknown as ProductRow) : null;
}

/**
 * Fresh image URLs for a set of SKUs, for carts that were filled before an
 * image moved. Returns cover-first galleries keyed by SKU; a SKU that no
 * longer exists is simply absent, so the caller keeps what it already has.
 */
export async function fetchProductImagesBySku(
  skus: string[],
): Promise<Record<string, string[]>> {
  ensureConfigured();
  const clean = [...new Set((skus ?? []).map((sku) => (sku ?? "").trim()).filter(Boolean))];
  if (clean.length === 0) return {};

  const { data, error } = await supabase
    .from("products")
    .select("sku, image_url, product_images(url, sort_order)")
    .in("sku", clean);
  if (error) throw new CatalogError(friendlyError(error.message));

  const images: Record<string, string[]> = {};
  for (const row of data ?? []) {
    const record = row as unknown as {
      sku?: string | null;
      image_url?: string | null;
      product_images?: { url?: string | null; sort_order?: number | null }[] | null;
    };
    const sku = toText(record.sku);
    if (!sku) continue;
    images[sku] = buildProductImages(record.image_url, record.product_images ?? null);
  }
  return images;
}

export async function fetchCategories(): Promise<Category[]> {
  ensureConfigured();
  const { data, error } = await supabase
    .from("categories")
    .select("slug, name_ar, sort_order, is_hidden")
    .order("sort_order", { ascending: true });

  if (error) throw new CatalogError(friendlyError(error.message));
  return (data ?? [])
    .filter((row) => !(row as { is_hidden?: boolean | null }).is_hidden)
    .map((row) => mapCategoryRow(row as CategoryRow));
}

/** One cheap head-only count per category, used for the sidebar and home page. */
export async function fetchCategoryCounts(slugs: string[]): Promise<Record<string, number>> {
  ensureConfigured();
  if (slugs.length === 0) return {};

  const entries = await Promise.all(
    slugs.map(async (slug) => {
      const { count, error } = await supabase
        .from("products")
        .select("sku", { count: "exact", head: true })
        .not("is_active", "is", false)
        .eq("category_slug", slug);
      if (error) throw new CatalogError(friendlyError(error.message));
      return [slug, count ?? 0] as const;
    }),
  );

  return Object.fromEntries(entries);
}

export async function fetchTotalProductCount(): Promise<number> {
  ensureConfigured();
  const { count, error } = await supabase
    .from("products")
    .select("sku", { count: "exact", head: true })
    .not("is_active", "is", false);

  if (error) throw new CatalogError(friendlyError(error.message));
  return count ?? 0;
}

/**
 * Brand facets for the shop sidebar. Only the `brand` column is read, and the
 * result is cached, so this never pulls the full product rows.
 */
export async function fetchBrandFacets(): Promise<{ name: string; count: number }[]> {
  ensureConfigured();
  const { data, error } = await supabase
    .from("products")
    .select("brand")
    .not("is_active", "is", false)
    .not("brand", "is", null)
    .order("brand", { ascending: true })
    .limit(5000);

  if (error) throw new CatalogError(friendlyError(error.message));

  const counts = new Map<string, number>();
  for (const row of data ?? []) {
    const name = toText((row as { brand: string | null }).brand);
    if (!name) continue;
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }

  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/**
 * The handsets the catalogue says it fits: the distinct `compatibility` values.
 * Read in pages because the API caps one response at 1000 rows, and only that
 * column is requested.
 */
export async function fetchCompatibilityFacets(): Promise<string[]> {
  ensureConfigured();
  const PAGE = 1000;
  const values = new Set<string>();

  for (let from = 0; from < 5000; from += PAGE) {
    const { data, error } = await supabase
      .from("products")
      .select("compatibility")
      .not("is_active", "is", false)
      .not("compatibility", "is", null)
      .order("compatibility", { ascending: true })
      .range(from, from + PAGE - 1);

    if (error) throw new CatalogError(friendlyError(error.message));

    const rows = data ?? [];
    for (const row of rows) {
      const value = toText((row as { compatibility: string | null }).compatibility);
      if (value) values.add(value);
    }
    if (rows.length < PAGE) break;
  }

  return [...values];
}

/**
 * Deals for the home page. Reads a bounded pool of discounted rows and keeps
 * the ones that save the shopper the most money, so the section never claims a
 * number it did not measure.
 *
 * The ranking is by the money saved, not by the percentage: the catalogue has
 * whole price tiers that share one percentage, and ranking by percentage filled
 * the row with four products at the same price. Ranking by what the shopper
 * actually keeps puts the real deals on top.
 */
/**
 * The columns the deals row reads. The row is ranked from a pool of every
 * discounted product, so the pool carries descriptions and search text for
 * rows that never reach a card; selecting `*` sent all of it on every home
 * page load. Only what mapProductRow and ProductCard use is requested here.
 */
const DEAL_POOL_COLUMNS =
  "sku,name_ar,brand,category_slug,product_type,price_egp,compare_price_egp,image_url,compatibility,stock,is_active";

export async function fetchTopDeals(limit = 4, pool = 60): Promise<Product[]> {
  ensureConfigured();
  const { data, error } = await supabase
    .from("products")
    .select(DEAL_POOL_COLUMNS)
    .not("is_active", "is", false)
    .not("compare_price_egp", "is", null)
    .order("compare_price_egp", { ascending: false, nullsFirst: false })
    .limit(pool);

  if (error) throw new CatalogError(friendlyError(error.message));

  const saving = (product: Product) => Math.max(0, product.originalPrice - product.price);

  const ranked = (data ?? [])
    .map((row) => mapProductRow(row as ProductRow))
    .filter((product) => product.discount > 0)
    .sort((a, b) => saving(b) - saving(a) || b.discount - a.discount || b.price - a.price);

  return pickVariedDeals(ranked, limit);
}

/** At most this many cards in the deals row may share one brand. */
const MAX_DEALS_PER_BRAND = 2;

/**
 * Values that appear in `products.brand` on accessories to mean "fits this
 * handset", not "made by this company".
 *
 * Every iPhone case and screen protector carries "Apple" and every Galaxy one
 * carries "Samsung", whichever factory made it, so capping the deals row on
 * those values groups unrelated makers together. They are not brands here.
 */
const COMPATIBILITY_BRANDS = new Set([
  "apple",
  "samsung",
  "oppo",
  "xiaomi",
  "honor",
  "realme",
  "vivo",
  "infinix",
  "huawei",
  "nothing",
  "oneplus",
  "redmi",
  "poco",
  "tecno",
  "nokia",
  "motorola",
]);

/** Labels in `products.brand` that name the same maker under two spellings. */
const BRAND_ALIASES: Record<string, string> = {
  "anker soundcore": "anker",
  soundcore: "anker",
};

/**
 * Chooses the deals row from an already ranked list.
 *
 * The row is ordered by money saved, but a row of four near-identical products
 * from one brand is useless to a shopper, so the pick is capped at
 * `MAX_DEALS_PER_BRAND` per brand and prefers a different product type for each
 * card. If the catalog cannot fill the row that way the row comes back shorter
 * rather than repeating a type: a gap is easier to spot than four chargers.
 *
 * The brand cap only counts real makers: `brand` doubles as the handset
 * compatibility on accessories (see `COMPATIBILITY_BRANDS`), and counting those
 * values would drop products for the wrong reason.
 */
export function pickVariedDeals(ranked: Product[], limit: number): Product[] {
  /** The maker behind a product, or "" when `brand` only names a handset. */
  const brandKey = (product: Product) => {
    const raw = (product.brand || "").trim().toLowerCase();
    if (!raw) return "";
    const maker = BRAND_ALIASES[raw] ?? raw;
    return COMPATIBILITY_BRANDS.has(maker) ? "" : maker;
  };
  const typeKey = (product: Product) =>
    (product.productType || product.category || "").trim().toLowerCase() ||
    `sku:${product.sku}`;

  const picked: Product[] = [];
  const perBrand = new Map<string, number>();
  const perType = new Map<string, number>();

  const take = (product: Product) => {
    picked.push(product);
    const maker = brandKey(product);
    if (maker) perBrand.set(maker, (perBrand.get(maker) ?? 0) + 1);
    perType.set(typeKey(product), (perType.get(typeKey(product)) ?? 0) + 1);
  };

  const roomForBrand = (product: Product) => {
    const maker = brandKey(product);
    return maker === "" || (perBrand.get(maker) ?? 0) < MAX_DEALS_PER_BRAND;
  };

  // First pass: one card per product type, two cards per brand at most.
  for (const product of ranked) {
    if (picked.length >= limit) break;
    if (!roomForBrand(product)) continue;
    if ((perType.get(typeKey(product)) ?? 0) > 0) continue;
    take(product);
  }

  // Second pass: allow a second card of a type, still two per brand.
  for (const product of ranked) {
    if (picked.length >= limit) break;
    if (picked.includes(product)) continue;
    if (!roomForBrand(product)) continue;
    if ((perType.get(typeKey(product)) ?? 0) >= 2) continue;
    take(product);
  }

  return picked;
}

/** Lowest priced product per category, used for the "starting from" badges. */
export async function fetchCategoryMinPrices(slugs: string[]): Promise<Record<string, number>> {
  ensureConfigured();
  if (slugs.length === 0) return {};

  const entries = await Promise.all(
    slugs.map(async (slug) => {
      const { data, error } = await supabase
        .from("products")
        .select("price_egp")
        .not("is_active", "is", false)
        .eq("category_slug", slug)
        .gt("price_egp", 0)
        .order("price_egp", { ascending: true })
        .limit(1);
      if (error) throw new CatalogError(friendlyError(error.message));
      const price = toNumber((data?.[0] as { price_egp: number | null } | undefined)?.price_egp, 0);
      return [slug, price] as const;
    }),
  );

  return Object.fromEntries(entries.filter(([, price]) => price > 0));
}

export async function fetchRelatedProducts(product: Product, limit = 4): Promise<Product[]> {
  ensureConfigured();
  if (!product.category) return [];

  const query = supabase
    .from("products")
    .select("*, product_images(url, sort_order)")
    .not("is_active", "is", false)
    .eq("category_slug", product.category)
    .neq("sku", product.sku);
  const { data, error } = await query.order("sku", { ascending: true }).limit(24);

  if (error) throw new CatalogError(friendlyError(error.message));

  return (data ?? [])
    .map((row) => mapProductRow(row as unknown as ProductRow))
    .filter((candidate) => candidate.price > 0)
    .sort((a, b) => Math.abs(a.price - product.price) - Math.abs(b.price - product.price))
    .slice(0, limit);
}

export async function fetchSearchSuggestions(term: string, limit = 5): Promise<Product[]> {
  const clean = sanitizeSearchTerm(term);
  if (!clean) return [];
  const result = await fetchProducts({ search: clean, page: 0, pageSize: Math.min(limit, MAX_PAGE_SIZE) });
  return result.items;
}
