import { describe, it, expect } from "vitest";
import {
  filterOrders,
  orderMatches,
  orderUnits,
  ORDER_STATUSES,
  phoneMatches,
  rangeStart,
  returnStockDoneMessage,
  returnStockIsBack,
  returnStockUndoneMessage,
  returnWaitsForStock,
  statusChangeMessage,
  statusError,
  statusLabel,
  statusReturnsStock,
  type OrderRow,
} from "@/lib/orders-desk";

const order = (patch: Partial<OrderRow> = {}): OrderRow => ({
  id: "o1",
  reference: "MM-1001",
  status: "pending",
  payment_method: "cod",
  customer_name: "محمود سلامة",
  customer_phone: "01001266115",
  alt_phone: null,
  governorate: "القاهرة",
  address: "شارع 9",
  notes: null,
  subtotal_egp: 200,
  shipping_egp: 50,
  total_egp: 250,
  created_at: "2026-12-11T09:00:00+02:00",
  stock_restored: false,
  stock_back_at: null,
  order_items: [
    { id: 1, sku: "X0022VTIHJ", name_snapshot: "جراب", quantity: 2, unit_price_egp: 100 },
  ],
  ...patch,
});

describe("finding an order in the desk", () => {
  it("finds a phone however it is typed", () => {
    expect(phoneMatches("01001266115", "0100 126 6115")).toBe(true);
    expect(phoneMatches("01001266115", "+20 100 126 6115")).toBe(true);
    expect(phoneMatches("01001266115", "1001266")).toBe(true);
    expect(phoneMatches("01001266115", "0111")).toBe(false);
    expect(phoneMatches(null, "0100")).toBe(false);
  });

  it("searches the reference, the customer, the phone and the product code", () => {
    expect(orderMatches(order(), "mm-1001")).toBe(true);
    expect(orderMatches(order(), "سلامة")).toBe(true);
    expect(orderMatches(order(), "01001266115")).toBe(true);
    expect(orderMatches(order(), "x0022")).toBe(true);
    expect(orderMatches(order(), "حاجة مش موجودة")).toBe(false);
    expect(orderMatches(order(), "   ")).toBe(true);
  });

  it("counts today from midnight and a week back from today", () => {
    const now = new Date("2026-12-11T12:00:00+02:00");
    expect(rangeStart("all", now)).toBeNull();
    expect(rangeStart("today", now)?.getHours()).toBe(0);
    const week = rangeStart("week", now);
    expect(week?.getDate()).toBe(5);
    const month = rangeStart("month", now);
    expect(month?.getDate()).toBe(1);
  });

  it("keeps only the orders inside the chosen range and status", () => {
    const orders = [
      order({ id: "a", created_at: "2026-12-11T08:00:00+02:00" }),
      order({ id: "b", created_at: "2026-12-05T08:00:00+02:00", status: "fulfilled" }),
      order({ id: "c", created_at: "2026-11-20T08:00:00+02:00" }),
    ];
    const now = new Date("2026-12-11T12:00:00+02:00");

    expect(filterOrders(orders, { term: "", range: "today", status: "all", now }).map((o) => o.id))
      .toEqual(["a"]);
    expect(filterOrders(orders, { term: "", range: "week", status: "all", now }).map((o) => o.id))
      .toEqual(["a", "b"]);
    expect(filterOrders(orders, { term: "", range: "all", status: "all", now })).toHaveLength(3);
    expect(
      filterOrders(orders, { term: "", range: "all", status: "fulfilled", now }).map((o) => o.id),
    ).toEqual(["b"]);
    expect(
      filterOrders(orders, { term: "MM-1001", range: "month", status: "all", now }).map((o) => o.id),
    ).toEqual(["a", "b"]);
  });
});

describe("order statuses", () => {
  it("offers the return status between delivered and cancelled", () => {
    expect(ORDER_STATUSES.map((status) => status.id)).toEqual([
      "pending",
      "confirmed",
      "fulfilled",
      "returned",
      "canceled",
    ]);
  });

  it("names every status in Arabic", () => {
    expect(statusLabel("returned")).toBe("مرتجع");
    expect(statusLabel("fulfilled")).toBe("تم التسليم");
    expect(statusLabel("something-else")).toBe("something-else");
  });

  it("only a cancellation puts the units back on the shelf by itself", () => {
    expect(statusReturnsStock("canceled")).toBe(true);
    expect(statusReturnsStock("returned")).toBe(false);
    expect(statusReturnsStock("fulfilled")).toBe(false);
  });

  it("a return waits for his word before the pieces count as stock", () => {
    const waiting = order({ status: "returned", stock_restored: false });
    const back = order({
      status: "returned",
      stock_restored: true,
      stock_back_at: "2026-12-19T17:40:00+02:00",
    });
    expect(returnWaitsForStock(waiting)).toBe(true);
    expect(returnStockIsBack(waiting)).toBe(false);
    expect(returnWaitsForStock(back)).toBe(false);
    expect(returnStockIsBack(back)).toBe(true);
    expect(returnWaitsForStock(order({ status: "canceled", stock_restored: true }))).toBe(false);
    expect(returnStockIsBack(order({ status: "pending" }))).toBe(false);
  });

  it("says a return is waiting, and a cancellation is back in stock", () => {
    const message = statusChangeMessage("MM-481322", "returned");
    expect(message).toContain("مرتجع");
    expect(message).toContain("لسه مرجعتش للمخزون");
    expect(statusChangeMessage("MM-481322", "canceled")).toContain("رجعت للمخزون");
    expect(statusChangeMessage("MM-481322", "confirmed")).toBe("الطلب MM-481322 بقى: تم التأكيد");
  });

  it("counts the pieces on an order and says what the stock action moved", () => {
    expect(orderUnits(order())).toBe(2);
    expect(orderUnits(order({ order_items: [] }))).toBe(0);
    expect(returnStockDoneMessage(4, 2, 2)).toBe("رجعت 4 قطعة للمخزون.");
    expect(returnStockDoneMessage(4, 1, 2)).toContain("1 صنف مش موجود في المنتجات");
    expect(returnStockUndoneMessage(4)).toBe("اتشالت 4 قطعة من المخزون تاني.");
  });

  it("turns the database's refusals into Arabic", () => {
    expect(statusError("a canceled order cannot be reopened")).toContain("الطلب الملغي");
    expect(statusError("not enough stock to reopen a returned order")).toContain("مرتجع");
    expect(statusError("not enough stock to take the pieces back out")).toContain("مش كفاية");
    expect(statusError("boom")).toContain("boom");
  });
});
