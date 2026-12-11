import { describe, it, expect } from "vitest";
import {
  checkNewProduct,
  draftFromProduct,
  EMPTY_NEW_PRODUCT,
  makeSku,
  parseStockInput,
  type NewProductDraft,
} from "@/lib/product-create";

const draft = (patch: Partial<NewProductDraft> = {}): NewProductDraft => ({
  ...EMPTY_NEW_PRODUCT,
  name: "جراب سيليكون iPhone 13 أزرق",
  categorySlug: "mobile-cases",
  price: "250",
  stock: "4",
  ...patch,
});

describe("the create-product form", () => {
  it("builds the row the desk saves, trimming the empty optional fields to null", () => {
    const result = checkNewProduct(
      draft({ brand: "  Apple ", productType: " جراب ", description: " ", compatibility: "" }),
      "MM-261211-120000",
      "https://cdn/cover.jpg",
    );

    expect(result.errors).toEqual({});
    expect(result.value).toEqual({
      sku: "MM-261211-120000",
      name_ar: "جراب سيليكون iPhone 13 أزرق",
      category_slug: "mobile-cases",
      brand: "Apple",
      product_type: "جراب",
      price_egp: 250,
      compare_price_egp: null,
      stock: 4,
      compatibility: null,
      description_ar: null,
      image_url: "https://cdn/cover.jpg",
      is_active: true,
    });
  });

  it("refuses a product with no name, no category or a broken price", () => {
    const result = checkNewProduct(
      draft({ name: "  ", categorySlug: "", price: "٢٥٠" }),
      "MM-1",
      null,
    );

    expect(result.value).toBeNull();
    expect(result.errors.name).toBeTruthy();
    expect(result.errors.categorySlug).toBeTruthy();
    expect(result.errors.price).toBeTruthy();
  });

  it("refuses a stock that is not a whole number", () => {
    expect(checkNewProduct(draft({ stock: "2.5" }), "MM-1", null).errors.stock).toBeTruthy();
    expect(checkNewProduct(draft({ stock: "-1" }), "MM-1", null).errors.stock).toBeTruthy();
    expect(checkNewProduct(draft({ stock: "12" }), "MM-1", null).value?.stock).toBe(12);
  });

  it("refuses a before-price that is not above the price", () => {
    expect(
      checkNewProduct(draft({ comparePrice: "250" }), "MM-1", null).errors.comparePrice,
    ).toBeTruthy();
    expect(
      checkNewProduct(draft({ comparePrice: "300" }), "MM-1", null).value?.compare_price_egp,
    ).toBe(300);
  });

  it("lets a product be added before its price is set, and keeps it hidden-safe at zero", () => {
    const result = checkNewProduct(draft({ price: "0" }), "MM-1", null);
    expect(result.errors).toEqual({});
    expect(result.value?.price_egp).toBe(0);
  });

  it("makes a readable code for the shop", () => {
    const sku = makeSku(new Date(2026, 11, 11, 9, 5, 7));
    expect(sku).toBe("MM-261211-090507");
    expect(makeSku(new Date(2026, 0, 2, 0, 0, 0))).toBe("MM-260102-000000");
  });

  it("reads stock as whole units only", () => {
    expect(parseStockInput(" 0 ")).toBe(0);
    expect(parseStockInput("40")).toBe(40);
    expect(parseStockInput("4.5")).toBeNull();
    expect(parseStockInput("")).toBeNull();
  });

  it("fills a copy from an existing product, leaving the discount blank", () => {
    const draft = draftFromProduct({
      sku: "X0022VTIHJ",
      name_ar: "Bump Silicon TPU",
      brand: "Apple",
      product_type: "جراب",
      category_slug: "mobile-cases",
      stock: 4,
      price_egp: 120,
      image_url: "https://cdn/cover.jpg",
      description_ar: "جراب",
      is_active: true,
    });

    expect(draft.name).toBe("Bump Silicon TPU - نسخة");
    expect(draft.categorySlug).toBe("mobile-cases");
    expect(draft.price).toBe("120");
    expect(draft.comparePrice).toBe("");
    expect(draft.stock).toBe("4");
    expect(checkNewProduct(draft, "MM-1", null).value?.is_active).toBe(true);
  });
});
