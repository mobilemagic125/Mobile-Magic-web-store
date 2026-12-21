/**
 * Shapes for product reviews.
 *
 * A review is written only by a customer who placed an order for that product,
 * so every review carries the order it came from. The storefront reads the
 * `product_reviews_public` view: it has the text and the name the customer is
 * shown under, never the phone number or the order id.
 */

/** One product's published rating: the count and the mean, nothing else. */
export interface ProductRating {
  sku: string;
  count: number;
  average: number;
}

/** A published review, as the storefront reads it. */
export interface ProductReview {
  id: string;
  sku: string;
  /** 1 to 5 stars. */
  rating: number;
  body: string | null;
  /** First name and the first letter of the family name: «أحمد م.». */
  authorName: string;
  adminReply: string | null;
  adminReplyAt: string | null;
  createdAt: string;
}

/** A review as the owner sees it in the desk, with the order it belongs to. */
export type ReviewStatus = "pending" | "published" | "hidden";

export interface AdminReview extends ProductReview {
  status: ReviewStatus;
  orderId: string;
  orderReference: string | null;
  productName: string | null;
  productImage: string | null;
}

/**
 * What `submit_product_review()` answers with when it says no. Each one has a
 * sentence of its own in `reviewErrorMessage()`.
 */
export type ReviewErrorCode =
  | "bad_rating"
  | "bad_phone"
  | "bad_product"
  | "body_too_long"
  | "order_not_found"
  | "order_not_eligible"
  | "not_in_order"
  | "already_reviewed"
  | "rate_limited"
  | "network"
  | "unknown";

export interface ReviewSubmitResult {
  ok: boolean;
  code?: ReviewErrorCode;
  /** Where the review landed: the desk first, or straight to the product page. */
  status?: ReviewStatus;
  review?: ProductReview;
}

/** The shop's one moderation switch. */
export interface ReviewSettings {
  autoPublish: boolean;
}

/** What the customer filled in on the review form. */
export interface ReviewDraft {
  reference: string;
  phone: string;
  rating: number;
  body: string;
}
