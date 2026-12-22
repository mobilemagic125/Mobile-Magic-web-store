/**
 * The owner's desk data layer.
 *
 * Everything here needs the signed-in owner: the database refuses these calls
 * for anyone else, so a wrong account sees an error, never a product it can
 * change. Reading the desk goes through security definer functions that return
 * only what the desk needs; writing goes to the columns the owner was granted.
 */
import { supabase } from "@/integrations/supabase/client";
import type { NewProductPayload } from "@/lib/product-create";
import { parseShipping, toItemsPayload, type OrderDraft } from "@/lib/order-edit";

export interface DeskSummary {
  todayOrders: number;
  todayValue: number;
  pendingOrders: number;
  totalOrders: number;
  zeroStock: number;
  lowStock: number;
  lowThreshold: number;
  /** Orders accepted while their governorate had no shipping rate. */
  unpricedShipping: number;
}

export interface DeskProduct {
  sku: string;
  name_ar: string | null;
  brand: string | null;
  product_type: string | null;
  compatibility: string | null;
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
  if (/duplicate key|unique constraint/i.test(message)) return "الكود ده مستخدم قبل كده. جرّب تحفظ تاني.";
  if (/bulk price would go below zero/i.test(message)) return "الدفعة دي هتخلي السعر أقل من صفر في صفوف. عدّل الرقم وجرب تاني.";
  if (/already put back/i.test(message)) return "الدفعة دي اترجعت قبل كده.";
  if (/not enough stock to take the pieces back out/i.test(message)) {
    return "مخزون المنتجات مش كفاية لشيل القطع من المخزون تاني.";
  }
  if (/does not exist/i.test(message) && /category/i.test(message)) return "القسم ده مش موجود.";
  if (/bulk (field|op|value|change)/i.test(message)) return "التغيير ده مش مسموح في التعديل الجماعي.";
  if (/category/i.test(message) && /foreign key/i.test(message)) return "القسم اللي اخترته مش موجود. اختار قسم تاني.";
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
  // A request that never answers would hold the counters at «—» for ever, so it
  // is given a deadline and treated as a failure the retry can see.
  const { data, error } = await supabase
    .rpc("desk_summary")
    .abortSignal(AbortSignal.timeout(15_000));
  if (error) throw new DeskError(friendlyError(error));
  const raw = (data ?? {}) as Record<string, unknown>;
  const { count: unpricedShipping } = await supabase
    .from("orders")
    .select("id", { count: "exact", head: true })
    .is("shipping_egp", null)
    .not("status", "in", "(canceled,returned)");
  return {
    todayOrders: toNumber(raw.today_orders),
    todayValue: toNumber(raw.today_value),
    pendingOrders: toNumber(raw.pending_orders),
    totalOrders: toNumber(raw.total_orders),
    zeroStock: toNumber(raw.zero_stock),
    lowStock: toNumber(raw.low_stock),
    lowThreshold: toNumber(raw.low_threshold) || 5,
    unpricedShipping: unpricedShipping ?? 0,
  };
}

export interface DeskGaps {
  total: number;
  hidden: number;
  no_image: number;
  no_brand: number;
  no_compat: number;
  no_desc: number;
  price_le_1: number;
}

/** How many rows are missing each thing, so the list can say what is left. */
export async function fetchDeskGaps(): Promise<DeskGaps> {
  const { data, error } = await supabase.rpc("desk_product_gaps");
  if (error) throw new DeskError(friendlyError(error));
  const raw = (data ?? {}) as Record<string, unknown>;
  return {
    total: toNumber(raw.total),
    hidden: toNumber(raw.hidden),
    no_image: toNumber(raw.no_image),
    no_brand: toNumber(raw.no_brand),
    no_compat: toNumber(raw.no_compat),
    no_desc: toNumber(raw.no_desc),
    price_le_1: toNumber(raw.price_le_1),
  };
}

export async function searchDeskProducts(
  term: string,
  gap: string | null = null,
  limit = 30,
): Promise<DeskProduct[]> {
  const { data, error } = await supabase.rpc("search_products_admin", {
    p_query: term,
    p_limit: limit,
    p_gap: gap,
  });
  if (error) throw new DeskError(friendlyError(error));
  return ((data ?? []) as DeskProduct[]).map((row) => ({
    ...row,
    stock: toNumber(row.stock),
    is_active: row.is_active !== false,
  }));
}

/** Where a batch runs: the list he is looking at, or the rows he ticked. */
export interface BulkScope {
  query: string;
  gap: string | null;
  skus: string[] | null;
}

export interface BulkPreviewRow {
  sku: string;
  name_ar: string | null;
  fields: { field: string; old: string | null; new: string | null }[];
}

export interface BulkPreview {
  scope: number;
  changed: number;
  blocked: number;
  bigMove: boolean;
  sample: BulkPreviewRow[];
}

function bulkArgs(scope: BulkScope, changes: unknown) {
  return {
    p_query: scope.query,
    p_gap: scope.gap,
    p_skus: scope.skus,
    p_changes: changes,
  };
}

/** The batch on paper: what it would change, and the first rows of it. */
export async function previewBulkEdit(
  scope: BulkScope,
  changes: { field: string; op: string; value: string | null }[],
): Promise<BulkPreview> {
  const { data, error } = await supabase.rpc("desk_bulk_preview", bulkArgs(scope, changes));
  if (error) throw new DeskError(friendlyError(error));
  const raw = (data ?? {}) as Record<string, unknown>;
  const sample = Array.isArray(raw.sample) ? (raw.sample as BulkPreviewRow[]) : [];
  return {
    scope: toNumber(raw.scope),
    changed: toNumber(raw.changed),
    blocked: toNumber(raw.blocked),
    bigMove: raw.big_move === true,
    sample,
  };
}

/** Runs the batch. Either every row moves or none does. */
export async function applyBulkEdit(
  scope: BulkScope,
  changes: { field: string; op: string; value: string | null }[],
): Promise<{ batchId: string | null; changed: number }> {
  const { data, error } = await supabase.rpc("desk_bulk_apply", bulkArgs(scope, changes));
  if (error) throw new DeskError(friendlyError(error));
  const raw = (data ?? {}) as Record<string, unknown>;
  return {
    batchId: typeof raw.batch_id === "string" ? raw.batch_id : null,
    changed: toNumber(raw.changed),
  };
}

/** Puts a batch back, where the value is still the one the batch wrote. */
export async function undoBulkEdit(batchId: string): Promise<{ restored: number }> {
  const { data, error } = await supabase.rpc("desk_bulk_undo", { p_batch_id: batchId });
  if (error) throw new DeskError(friendlyError(error));
  const raw = (data ?? {}) as Record<string, unknown>;
  return { restored: toNumber(raw.restored) };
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
  patch: {
    name_ar: string;
    brand: string | null;
    product_type: string | null;
    compatibility: string | null;
    price_egp: number;
    description_ar: string | null;
    image_url: string | null;
  },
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

/** The categories the shop uses, for the picker in the create form. */
export interface DeskCategory {
  slug: string;
  name_ar: string;
}

export async function fetchDeskCategories(): Promise<DeskCategory[]> {
  const { data, error } = await supabase
    .from("categories")
    .select("slug,name_ar,sort_order")
    .order("sort_order", { ascending: true });
  if (error) throw new DeskError(friendlyError(error));
  return ((data ?? []) as DeskCategory[]).filter((row) => Boolean(row.slug));
}

/** Creates the product row and returns the id the gallery rows hang off. */
export async function createProduct(
  payload: NewProductPayload,
): Promise<{ id: string; sku: string }> {
  const { data, error } = await supabase
    .from("products")
    .insert(payload)
    .select("id,sku")
    .maybeSingle();
  if (error) throw new DeskError(friendlyError(error));
  if (!data) throw new DeskError(NOT_ALLOWED);
  return data as { id: string; sku: string };
}

export interface DeskProductImage {
  id: string;
  url: string | null;
  sort_order: number | null;
}

/** The extra photos of one product, cover excluded, in the order the shop uses. */
export async function fetchProductImages(sku: string): Promise<DeskProductImage[]> {
  const { data: product, error: productError } = await supabase
    .from("products")
    .select("id")
    .eq("sku", sku)
    .maybeSingle();
  if (productError) throw new DeskError(friendlyError(productError));
  if (!product) return [];

  const { data, error } = await supabase
    .from("product_images")
    .select("id,url,sort_order")
    .eq("product_id", (product as { id: string }).id)
    .order("sort_order", { ascending: true });
  if (error) throw new DeskError(friendlyError(error));
  return ((data ?? []) as DeskProductImage[]).filter((row) => Boolean(row.url));
}

export async function addProductImages(productId: string, urls: string[]): Promise<void> {
  if (urls.length === 0) return;
  const { error } = await supabase.from("product_images").insert(
    urls.map((url, index) => ({ product_id: productId, url, sort_order: index + 1 })),
  );
  if (error) throw new DeskError(friendlyError(error));
}

export async function addProductImagesBySku(sku: string, urls: string[]): Promise<void> {
  if (urls.length === 0) return;
  const { data: product, error } = await supabase
    .from("products")
    .select("id")
    .eq("sku", sku)
    .maybeSingle();
  if (error) throw new DeskError(friendlyError(error));
  if (!product) throw new DeskError(NOT_ALLOWED);

  const existing = await fetchProductImages(sku);
  const nextOrder =
    existing.reduce((highest, row) => Math.max(highest, row.sort_order ?? 0), 0) + 1;
  const { error: insertError } = await supabase.from("product_images").insert(
    urls.map((url, index) => ({
      product_id: (product as { id: string }).id,
      url,
      sort_order: nextOrder + index,
    })),
  );
  if (insertError) throw new DeskError(friendlyError(insertError));
}

export async function deleteProductImage(id: string): Promise<void> {
  const { error } = await supabase.from("product_images").delete().eq("id", id);
  if (error) throw new DeskError(friendlyError(error));
}

/** Extra photos live beside the cover, one folder per product code. */
export async function uploadGalleryImage(
  sku: string,
  file: File,
  index: number,
): Promise<string> {
  const extension =
    (file.name.split(".").pop() ?? "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const path = `galleries/${sku}/${index}-${Date.now()}.${extension}`;
  const { error } = await supabase.storage
    .from("product-images")
    .upload(path, file, { upsert: false, contentType: file.type || undefined });
  if (error) throw new DeskError(friendlyError(error));
  const { data } = supabase.storage.from("product-images").getPublicUrl(path);
  return data.publicUrl;
}

/** Deletes a product and the gallery rows that hang off it. */
export async function deleteProduct(sku: string): Promise<void> {
  const { data: product, error: readError } = await supabase
    .from("products")
    .select("id")
    .eq("sku", sku)
    .maybeSingle();
  if (readError) throw new DeskError(friendlyError(readError));
  if (!product) throw new DeskError(NOT_ALLOWED);
  const productId = (product as { id: string }).id;

  const { error: imagesError } = await supabase
    .from("product_images")
    .delete()
    .eq("product_id", productId);
  if (imagesError) throw new DeskError(friendlyError(imagesError));

  const { error } = await supabase.from("products").delete().eq("id", productId);
  if (error) throw new DeskError(friendlyError(error));
}

/** Makes one of the gallery photos the cover the shop shows first. */
export async function setProductCover(sku: string, url: string): Promise<void> {
  const { data, error } = await supabase
    .from("products")
    .update({ image_url: url })
    .eq("sku", sku)
    .select("sku")
    .maybeSingle();
  if (error) throw new DeskError(friendlyError(error));
  if (!data) throw new DeskError(NOT_ALLOWED);
}

/** Rewrites the gallery order to the given sequence of photo ids. */
export async function saveProductImageOrder(
  order: { id: string; sort_order: number | null }[],
): Promise<void> {
  for (let index = 0; index < order.length; index += 1) {
    const row = order[index];
    if (row.sort_order === index + 1) continue;
    const { error } = await supabase
      .from("product_images")
      .update({ sort_order: index + 1 })
      .eq("id", row.id);
    if (error) throw new DeskError(friendlyError(error));
  }
}

/** One category as the desk edits it, with how many products sit inside. */
export interface DeskCategoryRow {
  slug: string;
  name_ar: string;
  sort_order: number;
  is_hidden: boolean;
  products: number;
}

export async function fetchDeskCategoriesDetailed(): Promise<DeskCategoryRow[]> {
  const { data, error } = await supabase
    .from("categories")
    .select("slug,name_ar,sort_order,is_hidden")
    .order("sort_order", { ascending: true });
  if (error) throw new DeskError(friendlyError(error));
  const rows = (data ?? []) as { slug: string; name_ar: string; sort_order: number | null; is_hidden: boolean | null }[];

  const counts: Record<string, number> = {};
  await Promise.all(
    rows.map(async (row) => {
      const { count } = await supabase
        .from("products")
        .select("sku", { count: "exact", head: true })
        .eq("category_slug", row.slug);
      counts[row.slug] = count ?? 0;
    }),
  );

  return rows.map((row) => ({
    slug: row.slug,
    name_ar: row.name_ar,
    sort_order: row.sort_order ?? 0,
    is_hidden: row.is_hidden === true,
    products: counts[row.slug] ?? 0,
  }));
}

/** A code for a new category that the shop can use in its links. */
export function makeCategorySlug(now: Date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `cat-${String(now.getFullYear() % 100)}${pad(now.getMonth() + 1)}${pad(
    now.getDate(),
  )}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
}

export async function createCategory(name: string): Promise<void> {
  const trimmed = name.trim();
  if (!trimmed) throw new DeskError("اسم القسم مطلوب.");

  const { data: last } = await supabase
    .from("categories")
    .select("sort_order")
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const nextOrder = Number((last as { sort_order?: number } | null)?.sort_order ?? 0) + 1;

  const { error } = await supabase
    .from("categories")
    .insert({ slug: makeCategorySlug(), name_ar: trimmed, sort_order: nextOrder, is_hidden: false });
  if (error) throw new DeskError(friendlyError(error));
}

export async function renameCategory(slug: string, name: string): Promise<void> {
  const trimmed = name.trim();
  if (!trimmed) throw new DeskError("اسم القسم مطلوب.");
  const { data, error } = await supabase
    .from("categories")
    .update({ name_ar: trimmed })
    .eq("slug", slug)
    .select("slug")
    .maybeSingle();
  if (error) throw new DeskError(friendlyError(error));
  if (!data) throw new DeskError(NOT_ALLOWED);
}

export async function setCategoryHidden(slug: string, hidden: boolean): Promise<void> {
  const { data, error } = await supabase
    .from("categories")
    .update({ is_hidden: hidden })
    .eq("slug", slug)
    .select("slug")
    .maybeSingle();
  if (error) throw new DeskError(friendlyError(error));
  if (!data) throw new DeskError(NOT_ALLOWED);
}

export async function saveCategoryOrder(order: { slug: string; sort_order: number }[]): Promise<void> {
  for (let index = 0; index < order.length; index += 1) {
    const row = order[index];
    if (row.sort_order === index + 1) continue;
    const { error } = await supabase
      .from("categories")
      .update({ sort_order: index + 1 })
      .eq("slug", row.slug);
    if (error) throw new DeskError(friendlyError(error));
  }
}

export async function deleteCategory(slug: string): Promise<void> {
  const { count, error: countError } = await supabase
    .from("products")
    .select("sku", { count: "exact", head: true })
    .eq("category_slug", slug);
  if (countError) throw new DeskError(friendlyError(countError));
  if ((count ?? 0) > 0) {
    throw new DeskError("القسم فيه منتجات، انقلها لقسم تاني أو اخفيه بدل الحذف.");
  }
  const { error } = await supabase.from("categories").delete().eq("slug", slug);
  if (error) throw new DeskError(friendlyError(error));
}

export interface DeskSales {
  weekOrders: number;
  weekValue: number;
  monthOrders: number;
  monthValue: number;
  allOrders: number;
  allValue: number;
  governorates: { governorate: string; orders: number; value: number }[];
  topProducts: { sku: string; name: string; quantity: number; value: number }[];
}

export async function fetchDeskSales(): Promise<DeskSales> {
  const { data, error } = await supabase.rpc("desk_sales");
  if (error) throw new DeskError(friendlyError(error));
  const raw = (data ?? {}) as Record<string, unknown>;
  const list = <T>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : []);
  return {
    weekOrders: toNumber(raw.week_orders),
    weekValue: toNumber(raw.week_value),
    monthOrders: toNumber(raw.month_orders),
    monthValue: toNumber(raw.month_value),
    allOrders: toNumber(raw.all_orders),
    allValue: toNumber(raw.all_value),
    governorates: list<{ governorate: string; orders: number; value: number }>(raw.governorates).map(
      (row) => ({ ...row, orders: toNumber(row.orders), value: toNumber(row.value) }),
    ),
    topProducts: list<{ sku: string; name: string; quantity: number; value: number }>(
      raw.top_products,
    ).map((row) => ({ ...row, quantity: toNumber(row.quantity), value: toNumber(row.value) })),
  };
}

/** One row of "what changed on this order", newest first. */
export interface OrderEditRow {
  id: number;
  field: string;
  old_value: string | null;
  new_value: string | null;
  changed_by: string | null;
  changed_at: string;
}

export async function fetchOrderEdits(orderId: string, limit = 8): Promise<OrderEditRow[]> {
  const { data, error } = await supabase
    .from("order_edits")
    .select("id,field,old_value,new_value,changed_by,changed_at")
    .eq("order_id", orderId)
    .order("changed_at", { ascending: false })
    .limit(limit);
  if (error) throw new DeskError(friendlyError(error));
  return (data ?? []) as OrderEditRow[];
}

export interface OrderEditResult {
  subtotal: number;
  shipping: number | null;
  total: number;
}

/**
 * Saves an edited order. One call, one transaction: the details, the lines, the
 * stock and the trail move together, and a refusal leaves everything as it was.
 */
export async function saveOrderEdit(
  orderId: string,
  draft: OrderDraft,
): Promise<OrderEditResult> {
  const { data, error } = await supabase.rpc("desk_update_order", {
    p_order_id: orderId,
    p_name: draft.customerName.trim(),
    p_phone: draft.customerPhone.trim(),
    p_alt_phone: draft.altPhone.trim() || null,
    p_governorate: draft.governorate.trim() || null,
    p_address: draft.address.trim(),
    p_notes: draft.notes.trim() || null,
    p_shipping: parseShipping(draft.shipping),
    p_items: toItemsPayload(draft),
  });
  if (error) throw new DeskError(friendlyError(error));

  const raw = (data ?? null) as
    | { ok?: boolean; error?: string; subtotal?: number; shipping?: number | null; total?: number }
    | null;
  if (!raw?.ok) throw new DeskError(raw?.error ?? RETRY);
  return {
    subtotal: toNumber(raw.subtotal),
    shipping: raw.shipping === null || raw.shipping === undefined ? null : toNumber(raw.shipping),
    total: toNumber(raw.total),
  };
}

export interface ReturnStockResult {
  units: number;
  lines: number;
  /** Every line on the order, including ones whose product left the catalog. */
  linesTotal: number;
}

/**
 * The pieces are in his hand and he has checked them: put them back on the
 * shelf. One call, one transaction, and the order remembers it.
 */
export async function putReturnBackInStock(orderId: string): Promise<ReturnStockResult> {
  const { data, error } = await supabase.rpc("desk_put_return_back", { p_order_id: orderId });
  if (error) throw new DeskError(friendlyError(error));
  const raw = (data ?? null) as
    | { ok?: boolean; error?: string; units?: number; lines?: number; lines_total?: number }
    | null;
  if (!raw?.ok) throw new DeskError(raw?.error ?? RETRY);
  return {
    units: toNumber(raw.units),
    lines: toNumber(raw.lines),
    linesTotal: toNumber(raw.lines_total),
  };
}

/** He put the pieces back and they were not right: take the same units off again. */
export async function takeReturnStockOutAgain(orderId: string): Promise<ReturnStockResult> {
  const { data, error } = await supabase.rpc("desk_take_return_out", { p_order_id: orderId });
  if (error) throw new DeskError(friendlyError(error));
  const raw = (data ?? null) as
    | { ok?: boolean; error?: string; units?: number; lines?: number; lines_total?: number }
    | null;
  if (!raw?.ok) throw new DeskError(raw?.error ?? RETRY);
  return {
    units: toNumber(raw.units),
    lines: toNumber(raw.lines),
    linesTotal: toNumber(raw.lines_total),
  };
}
