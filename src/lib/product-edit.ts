/**
 * What the desk accepts as a product edit. Kept apart from the screen so the
 * rules can be tested on their own; the database checks the same rules again
 * before it saves anything.
 */
export interface ProductDraft {
  name: string;
  brand: string;
  productType: string;
  compatibility: string;
  price: string;
  description: string;
  imageUrl: string;
}

export interface ProductEdit {
  name_ar: string;
  brand: string | null;
  product_type: string | null;
  compatibility: string | null;
  price_egp: number;
  description_ar: string | null;
  image_url: string | null;
}

export interface ProductDraftErrors {
  name?: string;
  price?: string;
  imageUrl?: string;
}

/** `value` is the row to save; it is null whenever `errors` has anything in it. */
export interface ProductDraftCheck {
  value: ProductEdit | null;
  errors: ProductDraftErrors;
}

/** A price the desk can save: zero or more, at most two decimals. */
export function parsePriceInput(value: string): number | null {
  const trimmed = value.trim().replace(/,/g, "");
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(trimmed)) return null;
  const parsed = Number.parseFloat(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

/** Empty is fine (the shop shows its placeholder), anything else must be a link. */
export function isImageUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  return /^https?:\/\/\S+$/i.test(trimmed);
}

export function checkProductDraft(draft: ProductDraft): ProductDraftCheck {
  const errors: ProductDraftErrors = {};

  const name = draft.name.trim();
  if (!name) errors.name = "اسم المنتج مطلوب.";

  const price = parsePriceInput(draft.price);
  if (price === null) errors.price = "اكتب سعر صحيح، مثال: 250 أو 249.99";

  if (!isImageUrl(draft.imageUrl)) {
    errors.imageUrl = "لينك الصورة لازم يبدأ بـ http أو https.";
  }

  if (Object.keys(errors).length > 0 || price === null) return { value: null, errors };

  const description = draft.description.trim();
  const imageUrl = draft.imageUrl.trim();
  const brand = draft.brand.trim();
  const productType = draft.productType.trim();
  const compatibility = draft.compatibility.trim();

  return {
    value: {
      name_ar: name,
      brand: brand || null,
      product_type: productType || null,
      compatibility: compatibility || null,
      price_egp: price,
      description_ar: description || null,
      image_url: imageUrl || null,
    },
    errors,
  };
}
