/**
 * Pure row -> view model mapping for the catalog. Kept separate from the
 * network layer so it can be unit tested without a database.
 */
import { getCategoryVisual, PLACEHOLDER_PRODUCT_IMAGE } from "@/data/category-visuals";
import type { Category, CategoryRow, Product, ProductImageRow, ProductRow } from "@/types/catalog";

export function toNumber(value: unknown, fallback = 0): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : fallback;
  if (typeof value === "string") {
    const parsed = Number(value.replace(/[^\d.-]/g, ""));
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

export function toText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value)) {
    return value
      .map((entry) => (typeof entry === "string" ? entry.trim() : ""))
      .filter(Boolean)
      .join("، ");
  }
  return "";
}

/**
 * Cover first, then the gallery rows in `sort_order`. Duplicates and empty
 * values are dropped, and a product with no image at all falls back to the
 * placeholder, so a single-image product keeps exactly the image it has today.
 */
export function buildProductImages(
  coverUrl: string | null | undefined,
  gallery: ProductImageRow[] | null | undefined,
): string[] {
  const ordered = [...(gallery ?? [])]
    .filter((image): image is ProductImageRow => Boolean(image))
    .sort((a, b) => toNumber(a.sort_order, 0) - toNumber(b.sort_order, 0))
    .map((image) => toText(image.url));

  const images: string[] = [];
  for (const url of [toText(coverUrl), ...ordered]) {
    if (url && !images.includes(url)) images.push(url);
  }

  return images.length > 0 ? images : [PLACEHOLDER_PRODUCT_IMAGE];
}

/** Maps a `products` row to the view model the UI renders. */
export function mapProductRow(row: ProductRow): Product {
  const sku = toText(row.sku);
  const price = Math.max(0, toNumber(row.price_egp, 0));
  const compare = toNumber(row.compare_price_egp, 0);
  const originalPrice = compare > price ? compare : price;
  const discount =
    originalPrice > price ? Math.round(((originalPrice - price) / originalPrice) * 100) : 0;
  const images = buildProductImages(row.image_url, row.product_images);

  return {
    id: sku,
    sku,
    name: toText(row.name_ar) || sku,
    brand: toText(row.brand),
    category: toText(row.category_slug),
    productType: toText(row.product_type),
    price,
    originalPrice,
    discount,
    image: images[0],
    images,
    description: toText(row.description_ar),
    compatibility: toText(row.compatibility),
    stock: Math.max(0, Math.trunc(toNumber(row.stock, 0))),
    isActive: row.is_active !== false,
  };
}

/** Maps a `categories` row to the view model, adding the local artwork. */
export function mapCategoryRow(row: CategoryRow): Category {
  const slug = toText(row.slug);
  const name = toText(row.name_ar) || slug;
  const visual = getCategoryVisual(slug, name);
  return {
    id: slug,
    name,
    image: visual.image,
    tagline: visual.tagline,
    tint: visual.tint,
    sortOrder: toNumber(row.sort_order, 999),
  };
}

/**
 * PostgREST builds `or=(...)` filters from a comma separated list, so a search
 * term must not carry commas, parentheses or wildcards of its own.
 */
export function sanitizeSearchTerm(raw: string): string {
  return raw
    .replace(/[,()*\\%_]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
}
