import { useCallback, useEffect, useSyncExternalStore } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchAllReviews,
  fetchProductReviews,
  fetchReviewSettings,
  setAutoPublish,
  setReviewReply,
  setReviewStatus,
  submitProductReview,
} from "@/lib/reviews-api";
import {
  getCachedRating,
  forgetRating,
  requestRatings,
  subscribeRatings,
} from "@/lib/ratings-store";
import type { ProductRating, ReviewDraft, ReviewSubmitResult } from "@/types/reviews";

const TWO_MINUTES = 2 * 60_000;

export const reviewKeys = {
  product: (sku: string) => ["reviews", "product", sku] as const,
  desk: ["reviews", "desk"] as const,
  settings: ["reviews", "settings"] as const,
};

/**
 * A product's rating for its card. `undefined` while it is being asked for,
 * `null` when the product has no reviews (the card then draws nothing).
 */
export function useProductRating(sku: string | undefined): ProductRating | null | undefined {
  const subscribe = useCallback((listener: () => void) => subscribeRatings(listener), []);
  const value = useSyncExternalStore(
    subscribe,
    () => (sku ? getCachedRating(sku) : undefined),
    () => undefined,
  );

  useEffect(() => {
    if (sku) requestRatings([sku]);
  }, [sku]);

  return value;
}

export function useProductReviews(sku: string | undefined) {
  return useQuery({
    queryKey: reviewKeys.product(sku ?? ""),
    queryFn: () => fetchProductReviews(sku ?? ""),
    enabled: Boolean(sku),
    staleTime: TWO_MINUTES,
    refetchOnWindowFocus: false,
  });
}

/** Sends a review, then refreshes the list and the card's star line. */
export function useSubmitReview(sku: string) {
  const queryClient = useQueryClient();
  return useMutation<ReviewSubmitResult, Error, ReviewDraft>({
    mutationFn: (draft) => submitProductReview({ ...draft, sku }),
    onSuccess: (result) => {
      if (!result.ok) return;
      void queryClient.invalidateQueries({ queryKey: reviewKeys.product(sku) });
      void queryClient.invalidateQueries({ queryKey: reviewKeys.desk });
      forgetRating(sku);
    },
  });
}

export function useAllReviews(enabled: boolean) {
  return useQuery({
    queryKey: reviewKeys.desk,
    queryFn: () => fetchAllReviews(),
    enabled,
    staleTime: 30_000,
  });
}

export function useReviewSettings(enabled: boolean) {
  return useQuery({
    queryKey: reviewKeys.settings,
    queryFn: fetchReviewSettings,
    enabled,
    staleTime: 60_000,
  });
}

export function useReviewModeration() {
  const queryClient = useQueryClient();
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: reviewKeys.desk });
    // The public views changed too; the product pages ask again on their own
    // next visit, and the card line is re-read here.
    void queryClient.invalidateQueries({ queryKey: ["reviews"] });
  };

  const status = useMutation({
    mutationFn: ({ id, next }: { id: string; next: "pending" | "published" | "hidden" }) =>
      setReviewStatus(id, next),
    onSuccess: refresh,
  });

  const autoPublish = useMutation({
    mutationFn: (next: boolean) => setAutoPublish(next),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: reviewKeys.settings });
    },
  });

  const reply = useMutation({
    mutationFn: ({ id, text }: { id: string; text: string }) => setReviewReply(id, text),
    onSuccess: refresh,
  });

  return { status, reply, autoPublish };
}
