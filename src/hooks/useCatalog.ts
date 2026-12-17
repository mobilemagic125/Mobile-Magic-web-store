import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import {
  fetchBestsellers,
  fetchBrandFacets,
  fetchCompatibilityFacets,
  fetchCategories,
  fetchCategoryCounts,
  fetchCategoryMinPrices,
  fetchNewArrivals,
  fetchProductBySku,
  fetchProducts,
  fetchRelatedProducts,
  fetchSearchSuggestions,
  fetchTopDeals,
  fetchTotalProductCount,
} from "@/lib/catalog-api";
import type { Product, ProductQuery } from "@/types/catalog";

const ONE_MINUTE = 60_000;
const FIVE_MINUTES = 5 * 60_000;
const TEN_MINUTES = 10 * 60_000;
const THIRTY_MINUTES = 30 * 60_000;

export const catalogKeys = {
  all: ["catalog"] as const,
  categories: ["catalog", "categories"] as const,
  categoryCounts: (slugs: string[]) => ["catalog", "category-counts", slugs.join("|")] as const,
  productCount: ["catalog", "product-count"] as const,
  brandFacets: ["catalog", "brand-facets"] as const,
  compatibilityFacets: ["catalog", "compatibility-facets"] as const,
  products: (query: ProductQuery) => ["catalog", "products", query] as const,
  product: (sku: string) => ["catalog", "product", sku] as const,
  related: (sku: string) => ["catalog", "related", sku] as const,
  suggestions: (term: string) => ["catalog", "suggestions", term] as const,
  topDeals: (limit: number) => ["catalog", "top-deals", limit] as const,
  bestsellers: (limit: number) => ["catalog", "bestsellers", limit] as const,
  newArrivals: (limit: number) => ["catalog", "new-arrivals", limit] as const,
  minPrices: (slugs: string[]) => ["catalog", "min-prices", slugs.join("|")] as const,
};

export function useCategories() {
  return useQuery({
    queryKey: catalogKeys.categories,
    queryFn: fetchCategories,
    staleTime: TEN_MINUTES,
  });
}

export function useCategoryCounts(slugs: string[]) {
  return useQuery({
    queryKey: catalogKeys.categoryCounts(slugs),
    queryFn: () => fetchCategoryCounts(slugs),
    enabled: slugs.length > 0,
    staleTime: TEN_MINUTES,
  });
}

export function useProductCount() {
  return useQuery({
    queryKey: catalogKeys.productCount,
    queryFn: fetchTotalProductCount,
    staleTime: TEN_MINUTES,
  });
}

export function useBrandFacets() {
  return useQuery({
    queryKey: catalogKeys.brandFacets,
    queryFn: fetchBrandFacets,
    staleTime: THIRTY_MINUTES,
  });
}

/** The handsets the catalogue fits, for the «موبايلك إيه؟» filter. */
export function useCompatibilityFacets() {
  return useQuery({
    queryKey: catalogKeys.compatibilityFacets,
    queryFn: fetchCompatibilityFacets,
    staleTime: THIRTY_MINUTES,
  });
}

export function useProducts(query: ProductQuery) {
  return useInfiniteQuery({
    queryKey: catalogKeys.products(query),
    queryFn: ({ pageParam }) => fetchProducts({ ...query, page: pageParam }),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => (lastPage.hasMore ? lastPage.page + 1 : undefined),
    // Stock moves as orders come in, so the grid refreshes when the customer
    // comes back to the tab instead of trusting a ten-minute-old list.
    staleTime: ONE_MINUTE,
    refetchOnWindowFocus: true,
  });
}

export function useProduct(sku: string | undefined) {
  return useQuery({
    queryKey: catalogKeys.product(sku ?? ""),
    queryFn: () => fetchProductBySku(sku ?? ""),
    enabled: Boolean(sku),
    // The page has to show the stock the database has now: a product can sell
    // out while the customer is reading it.
    staleTime: ONE_MINUTE,
    refetchOnWindowFocus: true,
  });
}

export function useRelatedProducts(product: Product | null | undefined) {
  return useQuery({
    queryKey: catalogKeys.related(product?.sku ?? ""),
    queryFn: () => fetchRelatedProducts(product as Product, 4),
    enabled: Boolean(product?.sku),
    staleTime: TEN_MINUTES,
  });
}

export function useSearchSuggestions(term: string) {
  const clean = term.trim();
  return useQuery({
    queryKey: catalogKeys.suggestions(clean),
    queryFn: () => fetchSearchSuggestions(clean, 5),
    enabled: clean.length >= 2,
    staleTime: FIVE_MINUTES,
    placeholderData: (previous) => previous,
  });
}

export function useTopDeals(limit = 4) {
  return useQuery({
    queryKey: catalogKeys.topDeals(limit),
    queryFn: () => fetchTopDeals(limit),
    staleTime: FIVE_MINUTES,
  });
}

export function useCategoryMinPrices(slugs: string[]) {
  return useQuery({
    queryKey: catalogKeys.minPrices(slugs),
    queryFn: () => fetchCategoryMinPrices(slugs),
    enabled: slugs.length > 0,
    staleTime: TEN_MINUTES,
  });
}

/**
 * The home page's two product rows. Bestsellers move as orders come in, so the
 * row is refetched after a few minutes; new arrivals change only when the owner
 * adds a product.
 */
export function useBestsellers(limit = 8) {
  return useQuery({
    queryKey: catalogKeys.bestsellers(limit),
    queryFn: () => fetchBestsellers(limit),
    staleTime: FIVE_MINUTES,
  });
}

export function useNewArrivals(limit = 8) {
  return useQuery({
    queryKey: catalogKeys.newArrivals(limit),
    queryFn: () => fetchNewArrivals(limit),
    staleTime: TEN_MINUTES,
  });
}
