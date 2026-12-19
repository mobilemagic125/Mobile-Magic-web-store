import { describe, it, expect } from "vitest";
import {
  buildCourierCsv,
  courierFileName,
  defuseCell,
  itemsSummary,
  piecesCount,
  shippableOrders,
} from "@/lib/courier-export";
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
  address: "٩ شارع الجلاء، الدور التالت",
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

describe("the courier sheet", () => {
  it("starts with the columns every courier asks for", () => {
    const csv = buildCourierCsv([order()]);
    const header = csv.split("\r\n")[0];
    expect(header).toBe(
      [
        "رقم الطلب",
        "التاريخ",
        "اسم العميل",
        "الموبايل",
        "موبايل بديل",
        "المحافظة",
        "العنوان",
        "المنتجات",
        "عدد القطع",
        "المبلغ عند الاستلام",
        "قيمة الشحن",
        "ملاحظات",
        "الحالة",
      ]
        .map((name) => `"${name}"`)
        .join(","),
    );
  });

  it("keeps one row per order and puts the cash to collect on it", () => {
    const csv = buildCourierCsv([order(), order({ id: "o2", reference: "MM-481323" })]);
    const rows = csv.split("\r\n");
    expect(rows).toHaveLength(3);
    expect(rows[1]).toContain('"MM-481322"');
    expect(rows[1]).toContain('"01001266115"');
    expect(rows[1]).toContain('"180.00"');
    expect(rows[1]).toContain('"تم التأكيد"');
  });

  it("survives a comma or a quote in an address without shifting the columns", () => {
    const csv = buildCourierCsv([order({ address: 'شارع "٩"، الدور ٣' })]);
    const row = csv.split("\r\n")[1];
    expect(row).toContain('"شارع ""٩""، الدور ٣"');
    expect(row.match(/","/g)?.length).toBe(12);
  });

  it("says what is inside and how many pieces", () => {
    const two = order({
      order_items: [
        { id: 1, sku: "SKU-1", name_snapshot: "جراب TPU", quantity: 2, unit_price_egp: 65 },
        { id: 2, sku: "SKU-2", name_snapshot: "شاحن 20 وات", quantity: 1, unit_price_egp: 200 },
      ],
    });
    expect(itemsSummary(two)).toBe("جراب TPU × 2 + شاحن 20 وات × 1");
    expect(piecesCount(two)).toBe(3);
  });

  it("leaves out the orders that never travel", () => {
    const kept = shippableOrders([
      order({ id: "a", status: "pending" }),
      order({ id: "b", status: "confirmed" }),
      order({ id: "c", status: "fulfilled" }),
      order({ id: "d", status: "canceled" }),
      order({ id: "e", status: "returned" }),
    ]);
    expect(kept.map((row) => row.id)).toEqual(["a", "b", "c"]);
  });

  it("stops a name or a note from running as a formula", () => {
    const csv = buildCourierCsv([
      order({ customer_name: "=SUM(1+1)", notes: "@cmd|' /C calc'!A0" }),
      order({ id: "o2", reference: "MM-2", customer_name: "+201001266115" }),
      order({ id: "o3", reference: "MM-3", customer_name: "-2+3" }),
    ]);
    const rows = csv.split("\r\n");
    expect(rows[1]).toContain('"\'=SUM(1+1)"');
    expect(rows[1]).toContain('"\'@cmd|\' /C calc\'!A0"');
    expect(rows[2]).toContain('"\'+201001266115"');
    expect(rows[3]).toContain('"\'-2+3"');
  });

  it("leaves ordinary text and a phone number exactly as they are", () => {
    expect(defuseCell("محمود سلامة")).toBe("محمود سلامة");
    expect(defuseCell("01001266115")).toBe("01001266115");
    expect(defuseCell("٩ شارع الجلاء")).toBe("٩ شارع الجلاء");
    expect(defuseCell("=1")).toBe("'=1");
    expect(defuseCell("+20")).toBe("'+20");
    expect(defuseCell("-1")).toBe("'-1");
    expect(defuseCell("@x")).toBe("'@x");
    expect(defuseCell("\tx")).toBe("'\tx");
  });

  it("names the file with the day and the minute it was made", () => {
    expect(courierFileName(new Date(2026, 11, 19, 0, 30))).toBe(
      "mobile-magic-orders-2026-12-19-0030.csv",
    );
  });
});
