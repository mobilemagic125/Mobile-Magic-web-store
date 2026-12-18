/**
 * Finding one order in the desk.
 *
 * He packs from a phone, with an order number from a customer on the line or a
 * phone number in a WhatsApp message, so the search reads every field he could
 * be given, and the ranges are the ones he actually asks for.
 */

export interface OrderItemRow {
  id: number;
  sku: string;
  name_snapshot: string;
  quantity: number;
  unit_price_egp: number;
}

export interface OrderRow {
  id: string;
  reference: string;
  status: string;
  payment_method: string;
  customer_name: string;
  customer_phone: string;
  alt_phone: string | null;
  governorate: string | null;
  address: string;
  notes: string | null;
  subtotal_egp: number;
  /** null when the governorate had no rate: the fee is settled with the customer. */
  shipping_egp: number | null;
  total_egp: number;
  created_at: string;
  order_items: OrderItemRow[];
}

/** The statuses the desk offers, in the order it offers them. */
export const ORDER_STATUSES: { id: string; label: string }[] = [
  { id: "pending", label: "جديد" },
  { id: "confirmed", label: "تم التأكيد" },
  { id: "fulfilled", label: "تم التسليم" },
  { id: "returned", label: "مرتجع" },
  { id: "canceled", label: "ملغي" },
];

export const ORDER_STATUS_LABELS: Record<string, string> = Object.fromEntries(
  ORDER_STATUSES.map((status) => [status.id, status.label]),
);

export function statusLabel(status: string): string {
  return ORDER_STATUS_LABELS[status] ?? status;
}

/** Statuses where the goods are back in the shop, so the units were restocked. */
export function statusReturnsStock(status: string): boolean {
  return status === "canceled" || status === "returned";
}

/** What to tell him after a status change, in his words. */
export function statusChangeMessage(reference: string, status: string): string {
  if (status === "returned") return `الطلب ${reference} مرتجع — القطع رجعت للمخزون.`;
  if (status === "canceled") return `الطلب ${reference} ملغي — القطع رجعت للمخزون.`;
  return `الطلب ${reference} بقى: ${statusLabel(status)}`;
}

/** The database's refusals, in Arabic, instead of an English exception. */
export function statusError(message: string): string {
  if (/canceled order cannot be reopened/i.test(message)) {
    return "الطلب الملغي ما ينفعش يرجع لحالة تانية.";
  }
  if (/not enough stock to reopen/i.test(message)) {
    return "مخزون المنتجات مش كفاية لرجوع الطلب من «مرتجع».";
  }
  return `تعذر تحديث حالة الطلب: ${message}`;
}

export type OrderRange = "all" | "today" | "week" | "month";

export const ORDER_RANGES: { id: OrderRange; label: string }[] = [
  { id: "all", label: "الكل" },
  { id: "today", label: "النهارده" },
  { id: "week", label: "٧ أيام" },
  { id: "month", label: "الشهر" },
];

/** Digits only, so 0100 126 6115 and +20 100 126 6115 both match the same order. */
export function digitsOnly(value: string): string {
  return value.replace(/[^\d]/g, "");
}

/** The same number with or without 20, with or without the leading zero. */
export function phoneCore(value: string): string {
  let digits = digitsOnly(value);
  if (digits.startsWith("20") && digits.length > 10) digits = digits.slice(2);
  if (digits.startsWith("0")) digits = digits.slice(1);
  return digits;
}

/** A phone typed without its leading zero or with the country code still matches. */
export function phoneMatches(stored: string | null, term: string): boolean {
  if (!stored) return false;
  const a = phoneCore(stored);
  const b = phoneCore(term);
  if (!a || !b || digitsOnly(term).length < 4) return false;
  return a.includes(b);
}

export function orderMatches(order: OrderRow, term: string): boolean {
  const trimmed = term.trim();
  if (!trimmed) return true;

  const lowered = trimmed.toLowerCase();
  if (order.reference.toLowerCase().includes(lowered)) return true;
  if (order.customer_name.toLowerCase().includes(lowered)) return true;
  if (phoneMatches(order.customer_phone, trimmed)) return true;
  if (phoneMatches(order.alt_phone, trimmed)) return true;
  if (order.order_items.some((item) => item.sku.toLowerCase().includes(lowered))) return true;

  return false;
}

/** Start of the range, in Cairo time, or null for "all". */
export function rangeStart(range: OrderRange, now: Date = new Date()): Date | null {
  if (range === "all") return null;
  const start = new Date(now.getTime());
  if (range === "today") {
    start.setHours(0, 0, 0, 0);
    return start;
  }
  if (range === "week") {
    start.setDate(start.getDate() - 6);
    start.setHours(0, 0, 0, 0);
    return start;
  }
  start.setDate(1);
  start.setHours(0, 0, 0, 0);
  return start;
}

export function filterOrders(
  orders: OrderRow[],
  options: { term: string; range: OrderRange; status: string; now?: Date },
): OrderRow[] {
  const since = rangeStart(options.range, options.now ?? new Date());
  return orders.filter((order) => {
    if (options.status !== "all" && order.status !== options.status) return false;
    if (since) {
      const created = new Date(order.created_at);
      if (Number.isNaN(created.getTime()) || created < since) return false;
    }
    return orderMatches(order, options.term);
  });
}
