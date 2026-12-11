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
  mapCategoryRow,
  mapProductRow,
  sanitizeSearchTerm,
  toNumber,
  toText,
} from "@/lib/catalog-mappers";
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
  return supabase.from("products").select("*", { count: "exact" });
}

type ProductSelect = ReturnType<typeof buildProductSelect>;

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

  let builder = buildProductSelect().not("is_active", "is", false);

  if (query.category) builder = builder.eq("category_slug", query.category);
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

  const term = sanitizeSearchTerm(query.search ?? "");
  const withTerm = (target: ProductSelect, columns: string[]): ProductSelect => {
    if (!term) return target;
    const pattern = `%${term}%`;
    return target.or(columns.map((column) => `${column}.ilike.${pattern}`).join(","));
  };

  const SEARCH_COLUMNS = ["name_ar", "brand", "compatibility", "product_type", "sku"];

  let response = await applySort(withTerm(builder, SEARCH_COLUMNS), query.sort ?? "featured").range(
    from,
    to,
  );

  // If one of the optional columns is not a plain text column, the combined
  // filter is rejected. Fall back to the core columns instead of losing search.
  if (response.error && term) {
    response = await applySort(withTerm(builder, ["name_ar", "brand", "sku"]), query.sort ?? "featured").range(
      from,
      to,
    );
  }

  const { data, error, count } = response;
  if (error) throw new CatalogError(friendlyError(error.message));

  const items = (data ?? []).map((row) => mapProductRow(row as ProductRow));
  const total = typeof count === "number" ? count : null;
  const hasMore = total !== null ? from + items.length < total : items.length === pageSize;

  return { items, total, hasMore, page };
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
 * Deals for the home page. Reads a bounded pool of discounted rows and keeps
 * the biggest real discounts, so the section never claims a number it did not
 * measure.
 */
export async function fetchTopDeals(limit = 4, pool = 60): Promise<Product[]> {
  ensureConfigured();
  const { data, error } = await supabase
    .from("products")
    .select("*")
    .not("is_active", "is", false)
    .not("compare_price_egp", "is", null)
    .order("compare_price_egp", { ascending: false, nullsFirst: false })
    .limit(pool);

  if (error) throw new CatalogError(friendlyError(error.message));

  return (data ?? [])
    .map((row) => mapProductRow(row as ProductRow))
    .filter((product) => product.discount > 0)
    .sort((a, b) => b.discount - a.discount || b.originalPrice - a.originalPrice)
    .slice(0, limit);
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

  const { data, error } = await supabase
    .from("products")
    .select("*")
    .not("is_active", "is", false)
    .eq("category_slug", product.category)
    .neq("sku", product.sku)
    .order("sku", { ascending: true })
    .limit(24);

  if (error) throw new CatalogError(friendlyError(error.message));

  return (data ?? [])
    .map((row) => mapProductRow(row as ProductRow))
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
