/**
 * The file he hands the shipping company.
 *
 * He has not picked a courier yet, so this is the plain sheet every Egyptian
 * courier takes: one row per order, the customer, the phone, the address, what
 * is inside, and the cash to collect at the door. When he chooses a company,
 * only the header names and the order of the columns change — the values are
 * already the ones every one of them asks for.
 *
 * Shape it to a company by editing COLUMNS below:
 *   Bosta    : order_ref, receiver_name, receiver_phone, receiver_address, cod
 *   Mylerz   : Order Number, Customer Name, Mobile, Address, COD Amount
 *   Aramex   : Order No, Consignee, Phone, Address, Collect Amount
 * Nothing else in the app depends on the order of these columns.
 */
import { statusLabel, type OrderRow } from "@/lib/orders-desk";

interface Column {
  header: string;
  value: (order: OrderRow) => string;
}

/** "جراب TPU × 2 + شاحن × 1" — one line, because a line break breaks an import. */
export function itemsSummary(order: OrderRow): string {
  return order.order_items
    .map((item) => `${item.name_snapshot.trim()} × ${item.quantity}`)
    .join(" + ");
}

export function piecesCount(order: OrderRow): number {
  return order.order_items.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
}

function money(value: number | null | undefined): string {
  return Number(value ?? 0).toFixed(2);
}

function when(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("en-GB", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Africa/Cairo",
  });
}

const COLUMNS: Column[] = [
  { header: "رقم الطلب", value: (order) => order.reference },
  { header: "التاريخ", value: (order) => when(order.created_at) },
  { header: "اسم العميل", value: (order) => order.customer_name },
  { header: "الموبايل", value: (order) => order.customer_phone },
  { header: "موبايل بديل", value: (order) => order.alt_phone ?? "" },
  { header: "المحافظة", value: (order) => order.governorate ?? "" },
  { header: "العنوان", value: (order) => order.address },
  { header: "المنتجات", value: (order) => itemsSummary(order) },
  { header: "عدد القطع", value: (order) => String(piecesCount(order)) },
  { header: "المبلغ عند الاستلام", value: (order) => money(order.total_egp) },
  { header: "قيمة الشحن", value: (order) => money(order.shipping_egp) },
  { header: "ملاحظات", value: (order) => order.notes ?? "" },
  { header: "الحالة", value: (order) => statusLabel(order.status) },
];

/** Orders that still need a courier: cancelled and returned ones do not travel. */
export function shippableOrders(orders: OrderRow[]): OrderRow[] {
  return orders.filter((order) => order.status !== "canceled" && order.status !== "returned");
}

/** A cell a spreadsheet would treat as a formula, not as text. */
const RISKY_START = /^[=+\-@\t\r]/;

/**
 * A name, an address or a note that starts with = + - @ (or a tab or a carriage
 * return) is a formula to Excel and to Sheets the moment the file opens: a
 * customer can type `=HYPERLINK(...)` into the name box at checkout and it would
 * run on the owner's machine. A leading apostrophe is the one marker both read
 * as "this is text", and both hide it in the cell, so the value still reads the
 * same to him. Everything else is left exactly as it is.
 */
export function defuseCell(value: string): string {
  return RISKY_START.test(value) ? `'${value}` : value;
}

function cell(value: string): string {
  // Everything is quoted so a name with a comma, a quote or a newline in an
  // address cannot shift the columns of the row after it.
  return `"${defuseCell(String(value)).replace(/"/g, '""')}"`;
}

/** The sheet itself: a header row and one row per order, CRLF line endings. */
export function buildCourierCsv(orders: OrderRow[]): string {
  const lines = [COLUMNS.map((column) => cell(column.header)).join(",")];
  for (const order of orders) {
    lines.push(COLUMNS.map((column) => cell(column.value(order))).join(","));
  }
  return lines.join("\r\n");
}

/** mobile-magic-orders-2026-12-19-0030.csv */
export function courierFileName(now: Date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return [
    "mobile-magic-orders",
    `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
    `${pad(now.getHours())}${pad(now.getMinutes())}`,
  ].join("-") + ".csv";
}

/**
 * Hands the file to the browser. The byte-order mark is what makes Excel read
 * the Arabic names and addresses as Arabic instead of mojibake.
 */
export function downloadCourierCsv(orders: OrderRow[], now: Date = new Date()): string {
  const filename = courierFileName(now);
  const blob = new Blob(["\uFEFF" + buildCourierCsv(orders)], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return filename;
}
