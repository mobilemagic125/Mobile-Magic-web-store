/**
 * The rules of a product review, away from the network and the screen.
 *
 * Everything here is a pure function so the form, the product page and the
 * tests agree on one answer: what a review needs before it can be sent, how a
 * rating is written, and what the shop says when the database refuses one.
 */
import { countedNoun, type CountForms } from "@/lib/arabic";
import { isValidEgyptPhone } from "@/lib/catalog";
import type {
  ProductRating,
  ProductReview,
  ReviewDraft,
  ReviewErrorCode,
} from "@/types/reviews";

/** The longest review the database stores; the box stops here too. */
export const REVIEW_BODY_MAX = 1000;

export const REVIEW_FORMS: CountForms = {
  one: "تقييم واحد",
  two: "تقييمان",
  few: "تقييمات",
  many: "تقييم",
};

const DAY_FORMS: CountForms = { one: "يوم واحد", two: "يومين", few: "أيام", many: "يوم" };

/**
 * What the customer reads when a review is not accepted. The codes come from
 * `submit_product_review()`; a wrong order number and a wrong mobile number
 * answer the same way on purpose, so the form cannot be used to find out which
 * order numbers exist.
 */
export function reviewErrorMessage(code: ReviewErrorCode | string | undefined): string {
  switch (code) {
    case "bad_rating":
      return "اختار عدد النجوم الأول.";
    case "bad_phone":
      return "رقم الموبايل مش مظبوط. اكتبه زي ما طلبت بيه، مثال: 01012345678.";
    case "body_too_long":
      return `الكلام طويل زيادة. أقصى حاجة ${REVIEW_BODY_MAX} حرف.`;
    case "order_not_found":
      return "مفيش طلب بالرقم ده على الموبايل ده. راجع رقم الطلب (زي MM-481322) ورقم الموبايل اللي طلبت بيه.";
    case "order_not_eligible":
      return "الطلب ده ملغي أو مرتجع، فمش بنقبل تقييم عليه.";
    case "not_in_order":
      return "المنتج ده مش موجود في الطلب ده.";
    case "already_reviewed":
      return "انت قيّمت المنتج ده قبل كده. كل عميل بيقيّم المنتج مرة واحدة.";
    case "rate_limited":
      return "محاولات كتير في وقت قصير. استنى شوية وجرب تاني.";
    case "bad_product":
      return "مش لاقيين المنتج ده في المتجر.";
    case "network":
      return "مفيش اتصال بالسيرفر. اتأكد من الإنترنت وجرب تاني.";
    default:
      return "تعذر إرسال التقييم. جرب تاني بعد شوية.";
  }
}

/**
 * The order number as the shop prints it: MM- plus six digits. A customer who
 * types just the six digits is understood, not corrected.
 */
export function normalizeOrderReference(value: string): string {
  const raw = (value ?? "").replace(/\s+/g, "").toUpperCase();
  if (!raw) return "";
  if (/^\d{6}$/.test(raw)) return `MM-${raw}`;
  if (/^MM\d{6}$/.test(raw)) return `MM-${raw.slice(2)}`;
  return raw;
}

export function isValidOrderReference(value: string): boolean {
  return /^MM-\d{6}$/.test(normalizeOrderReference(value));
}

export interface ReviewDraftErrors {
  reference?: string;
  phone?: string;
  rating?: string;
  body?: string;
}

/** What is wrong with the form right now. An empty object means it can go. */
export function validateReviewDraft(draft: ReviewDraft): ReviewDraftErrors {
  const errors: ReviewDraftErrors = {};

  if (!draft.reference.trim()) {
    errors.reference = "اكتب رقم الطلب.";
  } else if (!isValidOrderReference(draft.reference)) {
    errors.reference = "رقم الطلب شكله كده: MM-481322.";
  }

  if (!draft.phone.trim()) {
    errors.phone = "اكتب رقم الموبايل اللي طلبت بيه.";
  } else if (!isValidEgyptPhone(draft.phone)) {
    errors.phone = "رقم موبايل مصري غلط. مثال: 01012345678.";
  }

  if (!Number.isFinite(draft.rating) || draft.rating < 1 || draft.rating > 5) {
    errors.rating = "اختار من نجمة لخمس نجوم.";
  }

  if (draft.body.length > REVIEW_BODY_MAX) {
    errors.body = `أقصى حاجة ${REVIEW_BODY_MAX} حرف.`;
  }

  return errors;
}

export interface RatingSummary {
  count: number;
  /** Mean rating, 0 when there is nothing to average. */
  average: number;
  /** How many reviews each star count got, 5 down to 1. */
  distribution: { stars: number; count: number }[];
}

/** The numbers the product page prints above the reviews. */
export function summarizeReviews(reviews: ProductReview[]): RatingSummary {
  const counts = new Map<number, number>();
  let total = 0;
  for (const review of reviews) {
    const stars = Math.min(5, Math.max(1, Math.round(review.rating)));
    counts.set(stars, (counts.get(stars) ?? 0) + 1);
    total += stars;
  }
  const count = reviews.length;
  return {
    count,
    average: count > 0 ? total / count : 0,
    distribution: [5, 4, 3, 2, 1].map((stars) => ({
      stars,
      count: counts.get(stars) ?? 0,
    })),
  };
}

/** "4.5" / "5" — no trailing ".0" on a whole number. */
export function formatAverage(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "0";
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

/** The rating line on a card: "4.5 (12)". Nothing when there are no reviews. */
export function ratingLine(rating: ProductRating | null | undefined): string | null {
  if (!rating || rating.count <= 0) return null;
  return `${formatAverage(rating.average)} (${rating.count})`;
}

/** The first letter, for the circle beside a review. */
export function reviewInitial(name: string): string {
  const clean = (name ?? "").trim();
  return clean ? clean.slice(0, 1) : "؟";
}

const MONTHS_AR = [
  "يناير",
  "فبراير",
  "مارس",
  "أبريل",
  "مايو",
  "يونيو",
  "يوليو",
  "أغسطس",
  "سبتمبر",
  "أكتوبر",
  "نوفمبر",
  "ديسمبر",
];

/**
 * When a review was written, the way a person says it: today, yesterday, a few
 * days ago, then the date. `now` is passed in so the answer is testable.
 */
export function formatReviewDate(iso: string, now: Date = new Date()): string {
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) return "";

  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOfDay(now) - startOfDay(then)) / 86_400_000);

  if (days <= 0) return "النهاردة";
  if (days === 1) return "امبارح";
  if (days < 30) return `من ${countedNoun(days, DAY_FORMS)}`;

  return `${then.getDate()} ${MONTHS_AR[then.getMonth()]} ${then.getFullYear()}`;
}

/** "3 تقييمات" — the label beside the summary. */
export function reviewCountLabel(count: number): string {
  if (count <= 0) return "مفيش تقييمات";
  return countedNoun(count, REVIEW_FORMS);
}
