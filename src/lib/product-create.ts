/**
 * What the desk accepts as a brand new product.
 *
 * The rules live here, apart from the screen, so they can be tested on their
 * own. The database checks the important ones again before it saves anything.
 */
import { parsePriceInput } from "./product-edit";
import type { DeskProduct } from "./desk-api";

export interface NewProductDraft {
  name: string;
  categorySlug: string;
  brand: string;
  productType: string;
  price: string;
  comparePrice: string;
  stock: string;
  description: string;
  compatibility: string;
}

export interface NewProductErrors {
  name?: string;
  categorySlug?: string;
  price?: string;
  comparePrice?: string;
  stock?: string;
}

/** Exactly the columns the create form is allowed to write. */
export interface NewProductPayload {
  sku: string;
  name_ar: string;
  category_slug: string;
  brand: string | null;
  product_type: string | null;
  price_egp: number;
  compare_price_egp: number | null;
  stock: number;
  compatibility: string | null;
  description_ar: string | null;
  image_url: string | null;
  is_active: boolean;
}

export interface NewProductCheck {
  value: NewProductPayload | null;
  errors: NewProductErrors;
}

export const EMPTY_NEW_PRODUCT: NewProductDraft = {
  name: "",
  categorySlug: "",
  brand: "",
  productType: "",
  price: "",
  comparePrice: "",
  stock: "0",
  description: "",
  compatibility: "",
};

/** Whole units only: the shop counts pieces, not fractions. */
export function parseStockInput(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d{1,6}$/.test(trimmed)) return null;
  return Number.parseInt(trimmed, 10);
}

/** A code the shop can use as its own: readable on a phone, unique per second. */
export function makeSku(now: Date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  const day = `${pad(now.getFullYear() % 100)}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  const time = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  return `MM-${day}-${time}`;
}

export function checkNewProduct(
  draft: NewProductDraft,
  sku: string,
  coverUrl: string | null,
): NewProductCheck {
  const errors: NewProductErrors = {};

  const name = draft.name.trim();
  if (!name) errors.name = "اسم المنتج مطلوب.";

  const categorySlug = draft.categorySlug.trim();
  if (!categorySlug) errors.categorySlug = "اختار القسم.";

  const price = parsePriceInput(draft.price);
  if (price === null) errors.price = "اكتب سعر صحيح، مثال: 250 أو 249.99";

  const compareRaw = draft.comparePrice.trim();
  const comparePrice = compareRaw ? parsePriceInput(compareRaw) : null;
  if (compareRaw && comparePrice === null) {
    errors.comparePrice = "اكتب سعر صحيح، أو سيب الخانة فاضية.";
  } else if (comparePrice !== null && price !== null && comparePrice <= price) {
    errors.comparePrice = "السعر قبل الخصم لازم يكون أكبر من السعر.";
  }

  const stock = parseStockInput(draft.stock);
  if (stock === null) errors.stock = "اكتب كمية صحيحة، من غير كسور.";

  if (Object.keys(errors).length > 0 || price === null || stock === null) {
    return { value: null, errors };
  }

  const brand = draft.brand.trim();
  const productType = draft.productType.trim();
  const description = draft.description.trim();
  const compatibility = draft.compatibility.trim();
  const cover = (coverUrl ?? "").trim();

  return {
    value: {
      sku,
      name_ar: name,
      category_slug: categorySlug,
      brand: brand || null,
      product_type: productType || null,
      price_egp: price,
      compare_price_egp: comparePrice,
      stock,
      compatibility: compatibility || null,
      description_ar: description || null,
      image_url: cover || null,
      is_active: true,
    },
    errors: {},
  };
}

/** Fills the create form from an existing product, for "copy this product". */
export function draftFromProduct(product: DeskProduct): NewProductDraft {
  return {
    name: `${product.name_ar ?? ""} - نسخة`.trim(),
    categorySlug: product.category_slug ?? "",
    brand: product.brand ?? "",
    productType: product.product_type ?? "",
    price: product.price_egp != null ? String(product.price_egp) : "",
    comparePrice: "",
    stock: String(product.stock ?? 0),
    description: product.description_ar ?? "",
    compatibility: "",
  };
}
