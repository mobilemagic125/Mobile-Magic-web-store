/**
 * Ratings for product cards, in one request instead of one per card.
 *
 * A page can show forty cards; asking the database forty times for "does this
 * product have reviews" is the kind of thing that makes the grid slow. Cards
 * register their SKU here, the store collects them for a moment and asks once
 * for the whole set. A product that comes back with no reviews is cached as
 * `null`, so it is asked for exactly once per session.
 */
import { fetchProductRatings } from "@/lib/reviews-api";
import type { ProductRating } from "@/types/reviews";

/** `null` means "asked, this product has no reviews". */
type Entry = ProductRating | null;

const cache = new Map<string, Entry>();
const pending = new Set<string>();
const listeners = new Set<() => void>();
let flushTimer: ReturnType<typeof setTimeout> | null = null;

function notify() {
  for (const listener of [...listeners]) listener();
}

export function subscribeRatings(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getCachedRating(sku: string): Entry | undefined {
  return cache.get(sku);
}

async function flush() {
  flushTimer = null;
  const batch = [...pending];
  pending.clear();
  if (batch.length === 0) return;

  try {
    const rows = await fetchProductRatings(batch);
    const found = new Map(rows.map((row) => [row.sku, row]));
    for (const sku of batch) cache.set(sku, found.get(sku) ?? null);
    notify();
  } catch {
    // Nothing is cached on a failure, so the next card that mounts asks again
    // instead of remembering a wrong "no reviews".
  }
}

/** Registers SKUs the screen wants ratings for; the fetch is batched. */
export function requestRatings(skus: string[]) {
  let added = false;
  for (const raw of skus) {
    const sku = (raw ?? "").trim();
    if (!sku || cache.has(sku) || pending.has(sku)) continue;
    pending.add(sku);
    added = true;
  }
  if (!added) return;
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(() => {
    void flush();
  }, 20);
}

/** After a new review, this product's number is fetched again. */
export function forgetRating(sku: string) {
  const clean = (sku ?? "").trim();
  if (!clean) return;
  cache.delete(clean);
  notify();
  requestRatings([clean]);
}

/** Tests only: start from nothing. */
export function resetRatingCache() {
  cache.clear();
  pending.clear();
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
}
