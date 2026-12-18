import { describe, expect, it } from "vitest";
import {
  BULK_FIELDS,
  batchTooLarge,
  defaultChange,
  describeChange,
  fieldOption,
  formatBulkValue,
  needsTypedConfirm,
  validateChange,
} from "@/lib/bulk-edit";

describe("bulk edit rules", () => {
  it("offers the fields the shop actually needs in bulk, and nothing else", () => {
    expect(BULK_FIELDS.map((field) => field.id)).toEqual([
      "price_egp",
      "compare_price_egp",
      "stock",
      "brand",
      "product_type",
      "compatibility",
      "category_slug",
      "is_active",
    ]);
  });

  it("keeps a discount under 100%, because 100% is not a price", () => {
    expect(validateChange({ field: "price_egp", op: "pct_sub", value: "99" })).toBeNull();
    expect(validateChange({ field: "price_egp", op: "pct_sub", value: "100" })).toMatch(/أقل من ١٠٠/);
  });

  it("refuses a price that is not a number, and a stock that is not whole", () => {
    expect(validateChange({ field: "price_egp", op: "set", value: "٦٥" })).toMatch(/رقم/);
    expect(validateChange({ field: "price_egp", op: "sub", value: "-5" })).toMatch(/رقم/);
    expect(validateChange({ field: "stock", op: "set", value: "2.5" })).toMatch(/من غير كسور/);
    expect(validateChange({ field: "stock", op: "add", value: "12" })).toBeNull();
  });

  it("treats an empty text value as a mistake unless the op is clear", () => {
    expect(validateChange({ field: "brand", op: "set", value: "  " })).toMatch(/اكتب القيمة/);
    expect(validateChange({ field: "brand", op: "clear", value: null })).toBeNull();
    expect(validateChange({ field: "brand", op: "set", value: "Anker" })).toBeNull();
  });

  it("asks for a typed number above twenty rows and not below it", () => {
    expect(needsTypedConfirm(20)).toBe(false);
    expect(needsTypedConfirm(21)).toBe(true);
    expect(batchTooLarge(10000)).toBe(false);
    expect(batchTooLarge(10001)).toBe(true);
  });

  it("reads back as the sentence the owner sees", () => {
    expect(describeChange({ field: "price_egp", op: "pct_add", value: "10" })).toBe("السعر: +10%");
    expect(describeChange({ field: "stock", op: "add", value: "6" })).toBe("الكمية: +6");
    expect(describeChange({ field: "is_active", op: "set", value: "false" })).toContain("يتخبى");
    expect(describeChange({ field: "category_slug", op: "set", value: "cat-1" }, "جرابات")).toBe(
      "القسم: جرابات",
    );
  });

  it("shows a missing value as a dash, not as zero", () => {
    expect(formatBulkValue("price_egp", null)).toBe("—");
    expect(formatBulkValue("price_egp", "65")).toBe("65 ج");
    expect(formatBulkValue("is_active", "hidden")).toBe("متخبي");
  });

  it("starts every field on an operation it actually allows", () => {
    for (const field of BULK_FIELDS) {
      const change = defaultChange(field.id);
      expect(field.ops).toContain(change.op);
      expect(fieldOption(field.id).label.length).toBeGreaterThan(0);
    }
  });
});
