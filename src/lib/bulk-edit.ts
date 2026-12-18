/**
 * The rules of a bulk change, kept away from the screen so they can be tested
 * without a database: which fields may move in bulk, which operations each one
 * allows, and what the owner has to confirm before a big batch runs.
 *
 * The database refuses anything here that the client would let through, so this
 * file is the friendly half of the same rules, never the only guard.
 */
export type BulkFieldId =
  | "price_egp"
  | "compare_price_egp"
  | "stock"
  | "brand"
  | "product_type"
  | "compatibility"
  | "category_slug"
  | "is_active";

export type BulkOpId = "set" | "add" | "sub" | "pct_add" | "pct_sub" | "clear";

export type BulkFieldKind = "money" | "count" | "text" | "category" | "toggle";

export interface BulkChange {
  field: BulkFieldId;
  op: BulkOpId;
  value: string | null;
}

export interface BulkFieldOption {
  id: BulkFieldId;
  label: string;
  kind: BulkFieldKind;
  ops: BulkOpId[];
}

export const BULK_FIELDS: BulkFieldOption[] = [
  { id: "price_egp", label: "السعر", kind: "money", ops: ["set", "add", "sub", "pct_add", "pct_sub"] },
  {
    id: "compare_price_egp",
    label: "السعر قبل الخصم",
    kind: "money",
    ops: ["set", "pct_add", "clear"],
  },
  { id: "stock", label: "الكمية", kind: "count", ops: ["set", "add", "sub"] },
  { id: "brand", label: "الماركة", kind: "text", ops: ["set", "clear"] },
  { id: "product_type", label: "النوع", kind: "text", ops: ["set", "clear"] },
  { id: "compatibility", label: "متوافق مع", kind: "text", ops: ["set", "clear"] },
  { id: "category_slug", label: "القسم", kind: "category", ops: ["set"] },
  { id: "is_active", label: "الظهور", kind: "toggle", ops: ["set"] },
];

export const OP_LABELS: Record<BulkOpId, string> = {
  set: "خليه",
  add: "زوّد",
  sub: "قلّل",
  pct_add: "زوّد بنسبة %",
  pct_sub: "قلّل بنسبة %",
  clear: "فضّيه",
};

/** The batch a typed confirmation starts at: below this, a preview is enough. */
export const CONFIRM_ABOVE = 20;

export function fieldOption(field: BulkFieldId): BulkFieldOption {
  const found = BULK_FIELDS.find((option) => option.id === field);
  if (!found) throw new Error(`unknown bulk field: ${field}`);
  return found;
}

export function defaultOp(field: BulkFieldId): BulkOpId {
  return fieldOption(field).ops[0];
}

export function defaultChange(field: BulkFieldId): BulkChange {
  return { field, op: defaultOp(field), value: field === "is_active" ? "false" : "" };
}

/** What the change reads as, for the line above the preview. */
export function describeChange(change: BulkChange, categoryName?: string): string {
  const option = fieldOption(change.field);
  const value = change.value ?? "";
  if (change.field === "is_active") {
    return value === "false" ? "الظهور: يتخبى من المتجر" : "الظهور: يرجع للمتجر";
  }
  if (change.op === "clear") return `${option.label}: يتفضّى`;
  if (change.field === "category_slug") {
    return `${option.label}: ${categoryName ?? value}`;
  }
  if (change.op === "pct_add") return `${option.label}: +${value}%`;
  if (change.op === "pct_sub") return `${option.label}: -${value}%`;
  if (change.op === "add") return `${option.label}: +${value}`;
  if (change.op === "sub") return `${option.label}: -${value}`;
  return `${option.label}: ${value}`;
}

/** Null when the change is complete, otherwise the sentence the owner reads. */
export function validateChange(change: BulkChange): string | null {
  const option = fieldOption(change.field);
  const raw = (change.value ?? "").trim();

  if (change.op === "clear") return null;

  if (option.kind === "money") {
    if (raw === "") return "اكتب المبلغ أو النسبة الأول.";
    if (!/^\d+(\.\d+)?$/.test(raw)) return "اكتب رقم صحيح، من غير حروف.";
    if (change.op === "pct_sub" && Number(raw) >= 100) return "النسبة لازم تكون أقل من ١٠٠.";
    if (change.op === "pct_add" && Number(raw) > 500) return "النسبة كبيرة أوي، راجعها.";
    return null;
  }

  if (option.kind === "count") {
    if (raw === "") return "اكتب الكمية الأول.";
    if (!/^\d+$/.test(raw)) return "الكمية رقم صحيح، من غير كسور.";
    return null;
  }

  if (option.kind === "category") {
    return raw === "" ? "اختار القسم الأول." : null;
  }

  if (option.kind === "toggle") {
    return raw === "true" || raw === "false" ? null : "اختار ظاهر ولا متخبي.";
  }

  // Text: a bulk change that writes an empty string is a clear, and it says so.
  return raw === "" ? "اكتب القيمة، أو اختار «فضّيه»." : null;
}

/** Above this many rows the owner types the number before anything runs. */
export function needsTypedConfirm(changed: number): boolean {
  return changed > CONFIRM_ABOVE;
}

/** A value as the preview shows it: the old and the new, side by side. */
export function formatBulkValue(field: BulkFieldId, value: string | null): string {
  const option = fieldOption(field);
  if (value === null || value === "") return "—";
  if (option.kind === "money") {
    const number = Number(value);
    return Number.isFinite(number) ? `${number} ج` : value;
  }
  if (field === "is_active") return value === "active" || value === "true" ? "ظاهر" : "متخبي";
  return value;
}

/**
 * A ceiling that only catches a mistake, not a real batch: the whole catalogue
 * can be repriced in one go, which is what a supplier price change needs. The
 * typed confirmation, the preview and the undo are the real guards.
 */
export const MAX_BATCH = 10000;

export function batchTooLarge(changed: number): boolean {
  return changed > MAX_BATCH;
}
