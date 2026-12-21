import { describe, it, expect } from "vitest";
import {
  formatAverage,
  formatReviewDate,
  normalizeOrderReference,
  ratingLine,
  reviewCountLabel,
  reviewErrorMessage,
  reviewInitial,
  summarizeReviews,
  validateReviewDraft,
} from "@/lib/reviews";
import type { ProductReview } from "@/types/reviews";

/**
 * The rules a review lives by: what the form accepts, how a rating is written,
 * and what the shop says when the database turns a review down.
 */

const review = (over: Partial<ProductReview>): ProductReview => ({
  id: "r1",
  sku: "SKU-1",
  rating: 5,
  body: null,
  authorName: "أحمد م.",
  adminReply: null,
  adminReplyAt: null,
  createdAt: "2026-12-20T10:00:00.000Z",
  ...over,
});

describe("review form rules", () => {
  it("accepts the order number the way people type it", () => {
    expect(normalizeOrderReference("mm-481322")).toBe("MM-481322");
    expect(normalizeOrderReference(" 481322 ")).toBe("MM-481322");
    expect(normalizeOrderReference("MM481322")).toBe("MM-481322");
    expect(normalizeOrderReference("")).toBe("");
  });

  it("asks for a real order number, a real mobile, and at least one star", () => {
    const errors = validateReviewDraft({ reference: "123", phone: "1234", rating: 0, body: "" });
    expect(errors.reference).toBeTruthy();
    expect(errors.phone).toBeTruthy();
    expect(errors.rating).toBeTruthy();
    expect(errors.body).toBeUndefined();
  });

  it("lets a complete form through, with the text optional", () => {
    expect(
      validateReviewDraft({
        reference: "MM-481322",
        phone: "01012345678",
        rating: 4,
        body: "",
      }),
    ).toEqual({});
  });

  it("stops a review longer than the column", () => {
    const errors = validateReviewDraft({
      reference: "MM-481322",
      phone: "01012345678",
      rating: 4,
      body: "ا".repeat(1001),
    });
    expect(errors.body).toBeTruthy();
  });

  it("gives every refusal a sentence of its own", () => {
    expect(reviewErrorMessage("already_reviewed")).toContain("قيّمت المنتج");
    expect(reviewErrorMessage("order_not_found")).toContain("رقم الطلب");
    expect(reviewErrorMessage("not_in_order")).toContain("مش موجود في الطلب");
    expect(reviewErrorMessage("something_new")).toBe(reviewErrorMessage(undefined));
  });
});

describe("rating numbers", () => {
  it("counts the reviews and their mean", () => {
    const summary = summarizeReviews([
      review({ id: "a", rating: 5 }),
      review({ id: "b", rating: 4 }),
      review({ id: "c", rating: 4 }),
    ]);
    expect(summary.count).toBe(3);
    expect(formatAverage(summary.average)).toBe("4.3");
    expect(summary.distribution).toEqual([
      { stars: 5, count: 1 },
      { stars: 4, count: 2 },
      { stars: 3, count: 0 },
      { stars: 2, count: 0 },
      { stars: 1, count: 0 },
    ]);
  });

  it("has nothing to average for a product nobody reviewed", () => {
    const summary = summarizeReviews([]);
    expect(summary.count).toBe(0);
    expect(summary.average).toBe(0);
    expect(ratingLine(null)).toBeNull();
    expect(ratingLine({ sku: "SKU-1", count: 0, average: 0 })).toBeNull();
    expect(reviewCountLabel(0)).toBe("مفيش تقييمات");
  });

  it("writes a card line only where reviews exist", () => {
    expect(ratingLine({ sku: "SKU-1", count: 12, average: 4.5 })).toBe("4.5 (12)");
    expect(ratingLine({ sku: "SKU-1", count: 1, average: 5 })).toBe("5 (1)");
    expect(reviewCountLabel(1)).toBe("تقييم واحد");
    expect(reviewCountLabel(2)).toBe("تقييمان");
    expect(reviewCountLabel(5)).toBe("5 تقييمات");
    expect(reviewCountLabel(12)).toBe("12 تقييم");
  });

  it("uses the first letter of the reviewer for the circle", () => {
    expect(reviewInitial("أحمد م.")).toBe("أ");
    expect(reviewInitial("")).toBe("؟");
  });
});

describe("review dates", () => {
  const now = new Date(2026, 11, 21, 12, 0, 0);

  it("says today and yesterday the way a person does", () => {
    expect(formatReviewDate(new Date(2026, 11, 21, 1, 0, 0).toISOString(), now)).toBe("النهاردة");
    expect(formatReviewDate(new Date(2026, 11, 20, 23, 0, 0).toISOString(), now)).toBe("امبارح");
  });

  it("counts the recent days, then prints the date", () => {
    expect(formatReviewDate(new Date(2026, 11, 18, 9, 0, 0).toISOString(), now)).toBe("من 3 أيام");
    expect(formatReviewDate(new Date(2026, 10, 12, 9, 0, 0).toISOString(), now)).toBe(
      "12 نوفمبر 2026",
    );
  });
});
