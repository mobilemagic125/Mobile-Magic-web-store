/**
 * Changing an order after it has been placed.
 *
 * The customer calls back with a corrected address, a phone that was a digit
 * short, or one more case. The draft here is what the sheet edits; the database
 * does the rest in one transaction (desk_update_order), so the order, its lines,
 * the stock and the trail move together or not at all.
 */
import type { OrderRow } from "@/lib/orders-desk";

export interface OrderDraftItem {
  sku: string;
  name: string;
  quantity: number;
  /** What the line costs: the quoted price for a line already on the order. */
  unitPrice: number;
}

export interface OrderDraft {
  customerName: string;
  customerPhone: string;
  altPhone: string;
  governorate: string;
  address: string;
  notes: string;
  /** The shipping fee as typed. Empty means «يتأكد مع المتجر». */
  shipping: string;
  items: OrderDraftItem[];
}

export function draftFromOrder(order: OrderRow): OrderDraft {
  return {
    customerName: order.customer_name ?? "",
    customerPhone: order.customer_phone ?? "",
    altPhone: order.alt_phone ?? "",
    governorate: order.governorate ?? "",
    address: order.address ?? "",
    notes: order.notes ?? "",
    shipping:
      order.shipping_egp === null || order.shipping_egp === undefined
        ? ""
        : String(Number(order.shipping_egp)),
    items: order.order_items.map((item) => ({
      sku: item.sku,
      name: item.name_snapshot,
      quantity: Number(item.quantity) || 1,
      unitPrice: Number(item.unit_price_egp) || 0,
    })),
  };
}

/** Arabic-Indic digits are what an Arabic keyboard gives him: ٦٠ is 60. */
export function toLatinDigits(value: string): string {
  return value
    .replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0));
}

/** Empty means the fee is settled with the customer, not that it is zero. */
export function parseShipping(value: string): number | null {
  const trimmed = toLatinDigits(value).trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed.replace(/[^\d.]/g, ""));
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return Math.round(parsed * 100) / 100;
}

export function draftSubtotal(draft: OrderDraft): number {
  return Math.round(
    draft.items.reduce((sum, item) => sum + item.unitPrice * (Number(item.quantity) || 0), 0) * 100,
  ) / 100;
}

export function draftTotal(draft: OrderDraft): number {
  const shipping = parseShipping(draft.shipping);
  return Math.round((draftSubtotal(draft) + (shipping ?? 0)) * 100) / 100;
}

export function toItemsPayload(draft: OrderDraft): { sku: string; quantity: number }[] {
  return draft.items
    .filter((item) => item.sku)
    .map((item) => ({ sku: item.sku, quantity: Math.max(1, Math.round(Number(item.quantity) || 0)) }));
}

/** What stops a save, in his words, or null when the draft is fine. */
export function draftProblem(draft: OrderDraft): string | null {
  if (!draft.customerName.trim()) return "اسم العميل مطلوب.";
  if (draft.customerPhone.replace(/\D/g, "").length < 8) return "رقم الموبايل ناقص.";
  if (!draft.address.trim()) return "العنوان مطلوب.";
  if (draft.items.length === 0) return "الطلب لازم يبقى فيه منتج واحد على الأقل.";
  if (draft.items.some((item) => !Number.isFinite(Number(item.quantity)) || Number(item.quantity) < 1)) {
    return "الكمية لازم تكون ١ على الأقل.";
  }
  return null;
}

const FIELD_LABELS: { key: keyof OrderDraft; label: string }[] = [
  { key: "customerName", label: "الاسم" },
  { key: "customerPhone", label: "الموبايل" },
  { key: "altPhone", label: "الموبايل البديل" },
  { key: "governorate", label: "المحافظة" },
  { key: "address", label: "العنوان" },
  { key: "notes", label: "الملاحظات" },
  { key: "shipping", label: "الشحن" },
];

/** What this edit will actually change, so he sees it before he commits it. */
export function draftChanges(order: OrderRow, draft: OrderDraft): string[] {
  const original = draftFromOrder(order);
  const changes = FIELD_LABELS.filter(
    ({ key }) => String(original[key] ?? "").trim() !== String(draft[key] ?? "").trim(),
  ).map(({ label }) => label);

  const before = original.items
    .map((item) => `${item.sku}:${item.quantity}`)
    .sort()
    .join(",");
  const after = draft.items
    .map((item) => `${item.sku}:${item.quantity}`)
    .sort()
    .join(",");
  if (before !== after) changes.push("المنتجات");

  return changes;
}
