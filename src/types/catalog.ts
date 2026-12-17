/**
 * Shapes used by the storefront after the catalog moved to Supabase.
 *
 * `Product` is the view model the UI renders. It is built from a `products`
 * table row by `mapProductRow` in `src/lib/catalog-api.ts`. Only fields that
 * exist in the database (or are computed from them) are kept here: there are
 * no ratings, review counts or sales counters.
 */

export interface Product {
  /** Product identifier used in URLs and in the cart. Equal to `sku`. */
  id: string;
  sku: string;
  name: string;
  brand: string;
  /** Category slug, matches `categories.slug`. */
  category: string;
  productType: string;
  price: number;
  /** `compare_price_egp` when it is higher than the price, otherwise `price`. */
  originalPrice: number;
  /** Discount percentage derived from price and compare price, 0 when there is none. */
  discount: number;
  image: string;
  /** Cover image first, then any gallery images in their stored order. */
  images: string[];
  description: string;
  compatibility: string;
  stock: number;
  isActive: boolean;
}

export interface Category {
  /** Category slug, matches `products.category_slug`. */
  id: string;
  name: string;
  image: string;
  tagline: string;
  /** Soft gradient classes that tint the category tile. */
  tint: string;
  sortOrder: number;
}

export type ProductSort = "featured" | "newest" | "price-asc" | "price-desc" | "name";

export interface ProductQuery {
  category?: string | null;
  search?: string;
  /** A stored `compatibility` value, e.g. "iPhone 15 Pro". */
  model?: string | null;
  dealsOnly?: boolean;
  minPrice?: number | null;
  maxPrice?: number | null;
  /** When set, only these SKUs are returned (used by the wishlist view). */
  skus?: string[];
  sort?: ProductSort;
  /** Zero based page index. */
  page: number;
  pageSize: number;
}

export interface ProductPageResult {
  items: Product[];
  /** Exact match count for the current filters, or null when not requested. */
  total: number | null;
  hasMore: boolean;
  page: number;
}

/** Row shape of `public.product_images`. */
export interface ProductImageRow {
  url: string | null;
  sort_order: number | null;
}

/** Row shape of `public.products`, optionally with its gallery embedded. */
export interface ProductRow {
  id?: string;
  sku: string;
  name_ar: string | null;
  category_slug: string | null;
  product_type: string | null;
  brand: string | null;
  price_egp: number | string | null;
  compare_price_egp: number | string | null;
  stock: number | string | null;
  compatibility: string | string[] | null;
  description_ar: string | null;
  image_url: string | null;
  is_active: boolean | null;
  product_images?: ProductImageRow[] | null;
}

/** Row shape of `public.categories`. */
export interface CategoryRow {
  slug: string;
  name_ar: string | null;
  sort_order: number | null;
}
