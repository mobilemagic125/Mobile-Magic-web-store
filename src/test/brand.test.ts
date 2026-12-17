import { describe, expect, it } from "vitest";
import { brandContradictsName } from "@/lib/brand";

describe("brandContradictsName", () => {
  it("flags a brand that names a different maker than the product name", () => {
    expect(brandContradictsName("Puloka Flip Wallet Cover for iPhone 11 Pro Max Black", "Apple")).toBe(true);
    expect(brandContradictsName("اسكرينة شاشة زجاج HD FULL CLASS LITO iphone 16 PRO max", "Apple")).toBe(true);
    expect(brandContradictsName("اسكرينة خصوصية Lito 3D Full Tempered Glass For Samsung A54", "Samsung")).toBe(true);
    expect(brandContradictsName("Puloka Flip Wallet Cover for Samsung Galaxy S23 Ultra", "Samsung")).toBe(true);
  });

  it("leaves a brand alone when the name names no other maker", () => {
    expect(brandContradictsName("جراب سيليكون Bump Silicon TPU for Samsung Galaxy A54 5G", "Samsung")).toBe(false);
    expect(brandContradictsName("سماعة بلوتوث Anker Soundcore Liberty 5", "Anker Soundcore")).toBe(false);
    expect(brandContradictsName("اسكرينة شاشة زجاج Carbon Fiber for iphone 14 Pro", "Apple")).toBe(false);
    expect(brandContradictsName("شاحن عربية 7002 spark berry Smart Car charger", "Spark Berry")).toBe(false);
  });

  it("does not hide a brand when the name mentions only the phone it fits", () => {
    expect(brandContradictsName("Anker 20W charger for iPhone 15", "Anker")).toBe(false);
    expect(brandContradictsName("جراب ماجسيف Magnetic Case for iPhone (13/14)", "Apple")).toBe(false);
  });

  it("handles a missing brand or an empty name", () => {
    expect(brandContradictsName("Puloka case", null)).toBe(false);
    expect(brandContradictsName("", "Apple")).toBe(false);
  });
});
