import { describe, it, expect } from "vitest";
import {
  draftChanges,
  draftFromOrder,
  draftProblem,
  draftTotal,
  parseShipping,
  toItemsPayload,
} from "@/lib/order-edit";
import type { OrderRow } from "@/lib/orders-desk";

const order = (patch: Partial<OrderRow> = {}): OrderRow => ({
  id: "o1",
  reference: "MM-481322",
  status: "confirmed",
  payment_method: "cod",
  customer_name: "محمود سلامة",
  customer_phone: "01001266115",
  alt_phone: null,
  governorate: "القاهرة",
  address: "شارع 9",
  notes: null,
  subtotal_egp: 130,
  shipping_egp: 50,
  total_egp: 180,
  created_at: "2026-12-19T00:01:00+02:00",
  order_items: [
    { id: 1, sku: "SKU-1", name_snapshot: "جراب TPU", quantity: 2, unit_price_egp: 65 },
  ],
  ...patch,
});

describe("editing an order", () => {
  it("starts from the order as it is", () => {
    const draft = draftFromOrder(order());
    expect(draft.customerName).toBe("محمود سلامة");
    expect(draft.shipping).toBe("50");
    expect(draft.items).toEqual([
      { sku: "SKU-1", name: "جراب TPU", quantity: 2, unitPrice: 65 },
    ]);
  });

  it("reads an empty shipping box as «يتأكد مع المتجر», not as zero", () => {
    expect(parseShipping("")).toBeNull();
    expect(parseShipping("  ")).toBeNull();
    expect(parseShipping("٦٠")).toBe(60);
    expect(parseShipping("60.5")).toBe(60.5);
    expect(draftTotal({ ...draftFromOrder(order()), shipping: "" })).toBe(130);
  });

  it("adds the lines up with the new quantities", () => {
    const draft = draftFromOrder(order());
    draft.items[0].quantity = 3;
    draft.shipping = "60";
    expect(draftTotal(draft)).toBe(255);
  });

  it("names exactly what changed, and nothing when nothing did", () => {
    const base = order();
    expect(draftChanges(base, draftFromOrder(base))).toEqual([]);

    const draft = draftFromOrder(base);
    draft.address = "شارع 10";
    draft.items[0].quantity = 3;
    expect(draftChanges(base, draft)).toEqual(["العنوان", "المنتجات"]);
  });

  it("stops a save that would lose the customer's details", () => {
    const draft = draftFromOrder(order());
    draft.customerName = "  ";
    expect(draftProblem(draft)).toContain("اسم العميل");
    draft.customerName = "محمود";
    draft.customerPhone = "0100";
    expect(draftProblem(draft)).toContain("الموبايل");
    draft.customerPhone = "01001266115";
    draft.items = [];
    expect(draftProblem(draft)).toContain("منتج");
  });

  it("sends only the sku and the quantity to the database", () => {
    const draft = draftFromOrder(order());
    draft.items[0].quantity = 4;
    expect(toItemsPayload(draft)).toEqual([{ sku: "SKU-1", quantity: 4 }]);
  });
});
