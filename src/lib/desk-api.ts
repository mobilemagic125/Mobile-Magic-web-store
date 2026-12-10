/**
 * The owner's desk data layer.
 *
 * Everything here needs the signed-in owner: the database refuses these calls
 * for anyone else, so a wrong account sees an error, never a product it can
 * change. Reading the desk goes through security definer functions that return
 * only what the desk needs; writing goes to the columns the owner was granted.
 */
import { supabase } from "@/integrations/supabase/client";

export interface DeskSummary {
  todayOrders: number;
  todayValue: number;
  pendingOrders: number;
  totalOrders: number;
  zeroStock: number;
  lowStock: number;
  lowThreshold: number;
}

export interface DeskProduct {
  sku: string;
  name_ar: string | null;
  brand: string | null;
  product_type: string | null;
  category_slug: string | null;
  stock: number;
  price_egp: number | null;
  image_url: string | null;
  description_ar: string | null;
  is_active: boolean;
}

export interface ProductChangeRow {
  id: number;
  sku: string;
  name_snapshot: string | null;
  field: string;
  old_value: string | null;
  new_value: string | null;
  changed_by: string | null;
  changed_at: string;
}

export class DeskError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DeskError";
  }
}

const NOT_ALLOWED = "الحساب ده مش مسموح له يعدّل في المتجر.";
const RETRY = "تعذر الحفظ. جرّب تاني.";

function friendlyError(error: { message?: string } | null | undefined): string {
  const message = error?.message ?? "";
  if (/not allowed|row-level security|permission denied|42501/i.test(message)) return NOT_ALLOWED;
  if (/name cannot be empty/i.test(message)) return "اسم المنتج ما ينفعش يفضل فاضي.";
  if (/price cannot be negative/i.test(message)) return "السعر ما ينفعش يكون أقل من صفر.";
  if (/stock cannot be negative/i.test(message)) return "الكمية ما ينفعش تكون أقل من صفر.";
  if (/image must be a URL/i.test(message)) return "لينك الصورة لازم يبدأ بـ http أو https.";
  if (/failed to fetch|networkerror|network error/i.test(message)) return "مفيش اتصال بالسيرفر. جرّب تاني.";
  return message ? `تعذر الحفظ: ${message}` : RETRY;
}

function toNumber(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatWhen(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("ar-EG", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Cairo",
  });
}

export async function fetchDeskSummary(): Promise<DeskSummary> {
  const { data, error } = await supabase.rpc("desk_summary");
  if (error) throw new DeskError(friendlyError(error));
  const raw = (data ?? {}) as Record<string, unknown>;
  return {
    todayOrders: toNumber(raw.today_orders),
    todayValue: toNumber(raw.today_value),
    pendingOrders: toNumber(raw.pending_orders),
    totalOrders: toNumber(raw.total_orders),
    zeroStock: toNumber(raw.zero_stock),
    lowStock: toNumber(raw.low_stock),
    lowThreshold: toNumber(raw.low_threshold) || 5,
  };
}

export async function searchDeskProducts(term: string, limit = 30): Promise<DeskProduct[]> {
  const { data, error } = await supabase.rpc("search_products_admin", {
    p_query: term,
    p_limit: limit,
  });
  if (error) throw new DeskError(friendlyError(error));
  return ((data ?? []) as DeskProduct[]).map((row) => ({
    ...row,
    stock: toNumber(row.stock),
    is_active: row.is_active !== false,
  }));
}

export async function fetchProductChanges(sku: string, limit = 6): Promise<ProductChangeRow[]> {
  const { data, error } = await supabase
    .from("product_changes")
    .select("id,sku,name_snapshot,field,old_value,new_value,changed_by,changed_at")
    .eq("sku", sku)
    .order("changed_at", { ascending: false })
    .limit(limit);
  if (error) throw new DeskError(friendlyError(error));
  return (data ?? []) as ProductChangeRow[];
}

export async function saveProductStock(sku: string, stock: number): Promise<void> {
  const { data, error } = await supabase
    .from("products")
    .update({ stock })
    .eq("sku", sku)
    .select("sku,stock")
    .maybeSingle();
  if (error) throw new DeskError(friendlyError(error));
  if (!data) throw new DeskError(NOT_ALLOWED);
}

export async function saveProductDetails(
  sku: string,
  patch: { name_ar: string; price_egp: number; description_ar: string | null; image_url: string | null },
): Promise<void> {
  const { data, error } = await supabase
    .from("products")
    .update(patch)
    .eq("sku", sku)
    .select("sku")
    .maybeSingle();
  if (error) throw new DeskError(friendlyError(error));
  if (!data) throw new DeskError(NOT_ALLOWED);
}

export async function setProductVisibility(sku: string, active: boolean): Promise<void> {
  const { data, error } = await supabase
    .from("products")
    .update({ is_active: active })
    .eq("sku", sku)
    .select("sku,is_active")
    .maybeSingle();
  if (error) throw new DeskError(friendlyError(error));
  if (!data) throw new DeskError(NOT_ALLOWED);
}

/** Uploads a photo to the public product bucket and returns its link. */
export async function uploadProductImage(sku: string, file: File): Promise<string> {
  const extension = (file.name.split(".").pop() ?? "jpg")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "") || "jpg";
  const path = `${sku}-${Date.now()}.${extension}`;
  const { error } = await supabase.storage
    .from("product-images")
    .upload(path, file, { upsert: false, contentType: file.type || undefined });
  if (error) throw new DeskError(friendlyError(error));
  const { data } = supabase.storage.from("product-images").getPublicUrl(path);
  return data.publicUrl;
}
