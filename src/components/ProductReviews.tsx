import { useMemo, useState } from "react";
import { MessageSquareQuote, PenLine, ShieldCheck } from "lucide-react";
import StarRating from "@/components/StarRating";
import ReviewForm from "@/components/ReviewForm";
import { useProductReviews } from "@/hooks/useReviews";
import {
  formatAverage,
  formatReviewDate,
  reviewCountLabel,
  reviewInitial,
  summarizeReviews,
} from "@/lib/reviews";

interface ProductReviewsProps {
  sku: string;
  productName: string;
}

/**
 * Reviews on a product page.
 *
 * Most products have none, so the empty state is the one most shoppers see: it
 * says why it is empty and how a review gets here, rather than drawing five
 * hollow stars over nothing.
 */
const ProductReviews = ({ sku, productName }: ProductReviewsProps) => {
  const { data: reviews = [], isLoading, isError } = useProductReviews(sku);
  const [formOpen, setFormOpen] = useState(false);
  const summary = useMemo(() => summarizeReviews(reviews), [reviews]);

  const hasReviews = summary.count > 0;

  return (
    <section
      id="reviews"
      className="mt-12 bg-card border border-border rounded-2xl p-5 sm:p-7 shadow-soft scroll-mt-28"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <span className="text-xs font-bold text-primary uppercase tracking-wider">
            تقييمات العملاء
          </span>
          <h2 className="text-xl sm:text-2xl font-bold text-foreground mt-1">
            آراء اللي اشتروا المنتج
          </h2>
          {hasReviews && (
            <div className="flex items-center gap-2 mt-2 flex-wrap">
              <StarRating value={summary.average} size={16} />
              <span className="font-bold text-foreground tabular-price">
                {formatAverage(summary.average)}
              </span>
              <span className="text-sm text-muted-foreground">
                · {reviewCountLabel(summary.count)}
              </span>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setFormOpen(true)}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border-2 border-primary/30 text-primary font-bold text-sm hover:bg-primary/5 hover:border-primary/50 transition"
        >
          <PenLine size={16} />
          اكتب تقييمك
        </button>
      </div>

      {isLoading && (
        <div className="mt-6 space-y-3" aria-hidden="true">
          <div className="h-20 rounded-2xl bg-muted/60 animate-pulse" />
          <div className="h-20 rounded-2xl bg-muted/40 animate-pulse" />
        </div>
      )}

      {!isLoading && isError && (
        <p className="mt-5 text-sm font-semibold text-muted-foreground">
          تعذر تحميل التقييمات دلوقتي. جرّب تحديث الصفحة بعد شوية.
        </p>
      )}

      {!isLoading && !isError && hasReviews && (
        <>
          {/* The numbers first: a shopper wants the verdict before the stories. */}
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-[auto_1fr] gap-5 sm:gap-8 items-center bg-background border border-border/70 rounded-2xl p-4 sm:p-5">
            <div className="text-center sm:text-right">
              <div className="text-4xl font-bold text-foreground tabular-price leading-none">
                {formatAverage(summary.average)}
              </div>
              <div className="text-xs text-muted-foreground mt-1">من 5</div>
              <StarRating value={summary.average} size={15} className="mt-2 justify-center sm:justify-start" />
            </div>

            <div className="space-y-1.5">
              {summary.distribution.map(({ stars, count }) => {
                const width = summary.count > 0 ? Math.round((count / summary.count) * 100) : 0;
                return (
                  <div key={stars} className="flex items-center gap-2.5">
                    <span className="text-[11px] font-bold text-muted-foreground tabular-price w-8 text-left">
                      {stars} ★
                    </span>
                    <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-amber-400"
                        style={{ width: `${width}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-bold text-muted-foreground tabular-price w-6 text-left">
                      {count}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <ul className="mt-5 space-y-3">
            {reviews.map((review) => (
              <li key={review.id} className="border border-border/80 rounded-2xl p-4 bg-background">
                <div className="flex items-start gap-3">
                  <span className="w-9 h-9 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center flex-shrink-0 text-sm">
                    {reviewInitial(review.authorName)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-foreground">
                          {review.authorName}
                        </span>
                        <span className="text-[11px] font-bold text-success bg-success/10 px-2 py-0.5 rounded-md">
                          اشترى المنتج
                        </span>
                      </div>
                      <span className="text-[11px] text-muted-foreground">
                        {formatReviewDate(review.createdAt)}
                      </span>
                    </div>
                    <StarRating value={review.rating} size={13} className="mt-1.5" />
                    {review.body && (
                      <p className="text-sm text-foreground/90 leading-relaxed mt-2 whitespace-pre-line">
                        {review.body}
                      </p>
                    )}
                    {review.adminReply && (
                      <div className="mt-3 rounded-xl bg-primary/5 border border-primary/15 p-3">
                        <div className="text-[11px] font-bold text-primary mb-1">رد Mobile Magic</div>
                        <p className="text-xs text-foreground/90 leading-relaxed whitespace-pre-line">
                          {review.adminReply}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {!isLoading && !isError && !hasReviews && (
        <div className="mt-6 rounded-2xl border border-dashed border-border bg-background p-6 sm:p-8 text-center">
          <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary mx-auto flex items-center justify-center mb-4">
            <MessageSquareQuote size={26} />
          </div>
          <h3 className="text-base sm:text-lg font-bold text-foreground mb-1.5">
            لسه مفيش تقييمات على المنتج ده
          </h3>
          <p className="text-sm text-muted-foreground leading-relaxed max-w-md mx-auto">
            التقييمات هنا بتتكتب من عملاء اشتروا المنتج فعلاً من Mobile Magic — مفيش تقييمات
            منسوخة ولا أسماء وهمية. أول تقييم هيظهر هنا بعد أول طلب عليه.
          </p>
          <button
            type="button"
            onClick={() => setFormOpen(true)}
            className="inline-flex items-center gap-2 min-h-[44px] mt-5 px-5 rounded-xl bg-primary text-primary-foreground font-bold text-sm shadow-float"
          >
            <PenLine size={16} />
            عندك طلب على المنتج ده؟ اكتب تقييمك
          </button>
          <p className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground mt-3">
            <ShieldCheck size={12} />
            بنطابق رقم الطلب والموبايل، ومش بننشر أي بيانات تواصل.
          </p>
        </div>
      )}

      <ReviewForm
        open={formOpen}
        onOpenChange={setFormOpen}
        sku={sku}
        productName={productName}
      />
    </section>
  );
};

export default ProductReviews;
