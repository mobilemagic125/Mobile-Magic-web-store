/**
 * Reviews data layer.
 *
 * The storefront reads two views: `product_reviews_public` (published reviews,
 * without the customer's phone or order) and `product_ratings` (one row per
 * product that has reviews, so a card never draws an empty star row).
 *
 * Writing goes through the `submit_product_review` function: the browser sends
 * the order number, the mobile number, the product code, the stars and the
 * text, and the database decides whether that customer really bought the item.
 * Nothing here can create a review on its own.
 *
 * The desk reads the table itself, which only the signed-in owner may do.
 */
import { supabase, isSupabaseConfigured } from "@/integrations/supabase/client";
import type {
  AdminReview,
  ProductRating,
  ProductReview,
  ReviewDraft,
  ReviewSettings,
  ReviewStatus,
  ReviewSubmitResult,
} from "@/types/reviews";

export class ReviewError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ReviewError";
  }
}

function friendlyError(message: string): string {
  const text = (message ?? "").toLowerCase();
  if (text.includes("failed to fetch") || text.includes("networkerror")) {
    return "مفيش اتصال بالسيرفر. اتأكد من الإنترنت وجرب تاني.";
  }
  if (text.includes("permission denied") || text.includes("row-level security") || text.includes("42501")) {
    return "الحساب ده مش مسموح له يقرأ التقييمات.";
  }
  if (text.includes("does not exist") || text.includes("could not find the function")) {
    return "خدمة التقييمات لسه مش متفعلة على قاعدة البيانات.";
  }
  return `تعذر تحميل التقييمات: ${message}`;
}

function toNumber(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function toText(value: unknown): string {
  return typeof value === "string" ? value : "";
}

interface PublicReviewRow {
  id: string;
  sku: string;
  rating: number | string;
  body: string | null;
  author_name: string | null;
  admin_reply: string | null;
  admin_reply_at: string | null;
  created_at: string;
}

function mapReview(row: PublicReviewRow): ProductReview {
  return {
    id: row.id,
    sku: row.sku,
    rating: toNumber(row.rating),
    body: row.body ?? null,
    authorName: toText(row.author_name) || "عميل",
    adminReply: row.admin_reply ?? null,
    adminReplyAt: row.admin_reply_at ?? null,
    createdAt: row.created_at,
  };
}

/** Published reviews for one product, newest first. */
export async function fetchProductReviews(sku: string, limit = 30): Promise<ProductReview[]> {
  if (!isSupabaseConfigured) return [];
  const clean = (sku ?? "").trim();
  if (!clean) return [];

  const { data, error } = await supabase
    .from("product_reviews_public")
    .select("id, sku, rating, body, author_name, admin_reply, admin_reply_at, created_at")
    .eq("sku", clean)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw new ReviewError(friendlyError(error.message));
  return (data ?? []).map((row) => mapReview(row as unknown as PublicReviewRow));
}

/** The count and mean for a set of products, in one request. */
export async function fetchProductRatings(skus: string[]): Promise<ProductRating[]> {
  if (!isSupabaseConfigured) return [];
  const clean = [...new Set((skus ?? []).map((sku) => (sku ?? "").trim()).filter(Boolean))];
  if (clean.length === 0) return [];

  const { data, error } = await supabase
    .from("product_ratings")
    .select("sku, review_count, average_rating")
    .in("sku", clean);

  if (error) throw new ReviewError(friendlyError(error.message));
  return (data ?? []).map((row) => ({
    sku: toText((row as { sku?: unknown }).sku),
    count: toNumber((row as { review_count?: unknown }).review_count),
    average: toNumber((row as { average_rating?: unknown }).average_rating),
  }));
}

/**
 * Sends one review. The database answers with a code rather than an error when
 * it says no, so the form can explain what is wrong instead of showing a raw
 * Postgres message.
 */
export async function submitProductReview(draft: ReviewDraft & { sku: string }): Promise<ReviewSubmitResult> {
  if (!isSupabaseConfigured) return { ok: false, code: "network" };

  const { data, error } = await supabase.rpc("submit_product_review", {
    p_reference: draft.reference.trim(),
    p_phone: draft.phone.trim(),
    p_sku: draft.sku,
    p_rating: draft.rating,
    p_body: draft.body.trim() ? draft.body.trim() : null,
  });

  if (error) {
    const text = (error.message ?? "").toLowerCase();
    if (text.includes("failed to fetch") || text.includes("networkerror")) {
      return { ok: false, code: "network" };
    }
    return { ok: false, code: "unknown" };
  }

  const answer = (data ?? {}) as {
    ok?: boolean;
    code?: string;
    review?: PublicReviewRow & { status?: string };
  };
  if (!answer.ok) {
    return { ok: false, code: (answer.code as ReviewSubmitResult["code"]) ?? "unknown" };
  }

  return {
    ok: true,
    status: (answer.review?.status as ReviewStatus) ?? "pending",
    review: answer.review ? mapReview({ ...answer.review, sku: draft.sku }) : undefined,
  };
}

interface AdminReviewRow extends PublicReviewRow {
  status: string;
  order_id: string;
  products?: { name_ar: string | null; image_url: string | null } | null;
  orders?: { reference: string | null } | null;
}

/** Every review, published or hidden, for the owner's desk. */
export async function fetchAllReviews(limit = 200): Promise<AdminReview[]> {
  if (!isSupabaseConfigured) return [];

  const { data, error } = await supabase
    .from("product_reviews")
    .select(
      "id, sku, rating, body, author_name, admin_reply, admin_reply_at, created_at, status, order_id, products(name_ar, image_url), orders(reference)",
    )
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw new ReviewError(friendlyError(error.message));

  return (data ?? []).map((raw) => {
    const row = raw as unknown as AdminReviewRow;
    return {
      ...mapReview(row),
      status: row.status === "hidden" ? "hidden" : "published",
      orderId: row.order_id,
      orderReference: row.orders?.reference ?? null,
      productName: row.products?.name_ar ?? null,
      productImage: row.products?.image_url ?? null,
    };
  });
}

/** The shop's moderation switch: do new reviews publish on their own? */
export async function fetchReviewSettings(): Promise<ReviewSettings> {
  if (!isSupabaseConfigured) return { autoPublish: false };
  const { data, error } = await supabase
    .from("review_settings")
    .select("auto_publish")
    .maybeSingle();
  if (error) throw new ReviewError(friendlyError(error.message));
  return { autoPublish: Boolean((data as { auto_publish?: boolean } | null)?.auto_publish) };
}

export async function setAutoPublish(autoPublish: boolean): Promise<void> {
  const { error } = await supabase
    .from("review_settings")
    .update({ auto_publish: autoPublish })
    .eq("id", true);
  if (error) throw new ReviewError(friendlyError(error.message));
}

/** Approves, hides or shows a review. The customer's text is not touched. */
export async function setReviewStatus(id: string, status: ReviewStatus): Promise<void> {
  const { error } = await supabase.from("product_reviews").update({ status }).eq("id", id);
  if (error) throw new ReviewError(friendlyError(error.message));
}

/** The shop's answer under a review; an empty string removes it. */
export async function setReviewReply(id: string, reply: string): Promise<void> {
  const clean = reply.trim();
  const { error } = await supabase
    .from("product_reviews")
    .update({ admin_reply: clean ? clean : null })
    .eq("id", id);
  if (error) throw new ReviewError(friendlyError(error.message));
}
