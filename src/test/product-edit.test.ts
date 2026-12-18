import { describe, it, expect } from "vitest";
import { checkProductDraft, isImageUrl, parsePriceInput } from "@/lib/product-edit";
import { parseStockInput, stockLabel, stockLevel } from "@/lib/stock";

describe("parsePriceInput", () => {
  it("accepts whole pounds and piastres", () => {
    expect(parsePriceInput("250")).toBe(250);
    expect(parsePriceInput("249.99")).toBe(249.99);
    expect(parsePriceInput("0")).toBe(0);
    expect(parsePriceInput(" 1,250 ")).toBe(1250);
  });

  it("refuses what the database would refuse", () => {
    expect(parsePriceInput("")).toBeNull();
    expect(parsePriceInput("-5")).toBeNull();
    expect(parsePriceInput("12.345")).toBeNull();
    expect(parsePriceInput("سعر")).toBeNull();
    expect(parsePriceInput("1e5")).toBeNull();
  });
});

describe("isImageUrl", () => {
  it("allows empty and real links", () => {
    expect(isImageUrl("")).toBe(true);
    expect(isImageUrl("https://cdn.example.com/a.jpg")).toBe(true);
    expect(isImageUrl("http://example.com/a.png")).toBe(true);
  });

  it("refuses anything else", () => {
    expect(isImageUrl("example.com/a.jpg")).toBe(false);
    expect(isImageUrl("javascript:alert(1)")).toBe(false);
  });
});

describe("checkProductDraft", () => {
  const base = {
    name: "شاحن أنكر",
    brand: "",
    productType: "",
    compatibility: "",
    price: "350",
    description: "",
    imageUrl: "",
  };

  it("returns the row the desk will save", () => {
    const result = checkProductDraft({ ...base, description: " أصلي ", imageUrl: " " });
    expect(result.errors).toEqual({});
    expect(result.value).toEqual({
      name_ar: "شاحن أنكر",
      brand: null,
      product_type: null,
      compatibility: null,
      price_egp: 350,
      description_ar: "أصلي",
      image_url: null,
    });
  });

  it("carries the brand, the type and the compatibility into the row", () => {
    const result = checkProductDraft({
      ...base,
      brand: " Anker ",
      productType: "شاحن",
      compatibility: " iPhone 15 ",
    });
    expect(result.errors).toEqual({});
    expect(result.value).toMatchObject({
      brand: "Anker",
      product_type: "شاحن",
      compatibility: "iPhone 15",
    });
  });

  it("reports every problem at once", () => {
    const result = checkProductDraft({
      name: " ",
      brand: "",
      productType: "",
      compatibility: "",
      price: "abc",
      description: "",
      imageUrl: "x",
    });
    expect(result.value).toBeNull();
    expect(Object.keys(result.errors).sort()).toEqual(["imageUrl", "name", "price"]);
  });
});

describe("stock helpers used by the desk", () => {
  it("reads a stock number the same way the database does", () => {
    expect(parseStockInput("0")).toBe(0);
    expect(parseStockInput(" 12 ")).toBe(12);
    expect(parseStockInput("-1")).toBeNull();
    expect(parseStockInput("2.5")).toBeNull();
    expect(parseStockInput("")).toBeNull();
  });

  it("labels the three levels the owner cares about", () => {
    expect(stockLevel(0)).toBe("out");
    expect(stockLevel(1)).toBe("low");
    expect(stockLevel(5)).toBe("low");
    expect(stockLevel(6)).toBe("ok");
    expect(stockLabel(0)).toContain("خلص");
    expect(stockLabel(3)).toContain("3");
  });
});
