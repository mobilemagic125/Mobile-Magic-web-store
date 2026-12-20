import { useMemo, useState } from "react";
import { Eye, EyeOff, Loader2, MessageSquareQuote, Reply, Star } from "lucide-react";
import { toast } from "sonner";
import StarRating from "@/components/StarRating";
import { useAllReviews, useReviewModeration } from "@/hooks/useReviews";
import { formatReviewDate, reviewCountLabel } from "@/lib/reviews";
import type { AdminReview } from "@/types/reviews";

type Filter = "all" | "published" | "hidden";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "الكل" },
  { id: "published", label: "المنشورة" },
  { id: "hidden", label: "المخفية" },
];

/**
 * Reviews in the owner's desk.
 *
 * He can see every review with the order it came from, hide one from the store,
 * and answer it. The text itself is the customer's: it cannot be edited here,
 * and the database refuses any change to it.
 */
const ReviewsPanel = () => {
  const { data: reviews = [], isLoading, isError, error } = useAllReviews(true);
  const { status, reply } = useReviewModeration();
  const [filter, setFilter] = useState<Filter>("all");
  const [replyFor, setReplyFor] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");

  const shown = useMemo(
    () => (filter === "all" ? reviews : reviews.filter((review) => review.status === filter)),
    [reviews, filter],
  );

  const counts = useMemo(
    () => ({
      all: reviews.length,
      published: reviews.filter((review) => review.status === "published").length,
      hidden: reviews.filter((review) => review.status === "hidden").length,
    }),
    [reviews],
  );

  const toggleStatus = async (review: AdminReview) => {
    const next = review.status === "published" ? "hidden" : "published";
    try {
      await status.mutateAsync({ id: review.id, next });
      toast.success(next === "hidden" ? "التقييم اتخفى من المتجر" : "التقييم رجع ظاهر في المتجر");
    } catch {
      toast.error("تعذر تغيير حالة التقييم. جرّب تاني.");
    }
  };

  const saveReply = async (review: AdminReview) => {
    try {
      await reply.mutateAsync({ id: review.id, text: replyText });
      toast.success(replyText.trim() ? "الرد اتحفظ وظهر تحت التقييم" : "الرد اتشال");
      setReplyFor(null);
      setReplyText("");
    } catch {
      toast.error("تعذر حفظ الرد. جرّب تاني.");
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 mb-4">
        {FILTERS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            className={`inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl text-sm font-bold border transition ${
              filter === id
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-card text-foreground border-border"
            }`}
          >
            {label}
            <span className="tabular-price text-[11px] opacity-80">{counts[id]}</span>
          </button>
        ))}
      </div>

      {isLoading && (
        <div className="space-y-3" aria-hidden="true">
          <div className="h-24 rounded-2xl bg-muted/60 animate-pulse" />
          <div className="h-24 rounded-2xl bg-muted/40 animate-pulse" />
        </div>
      )}

      {isError && (
        <p className="text-sm font-bold text-destructive">
          {error instanceof Error ? error.message : "تعذر تحميل التقييمات."}
        </p>
      )}

      {!isLoading && !isError && reviews.length === 0 && (
        <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center">
          <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary mx-auto flex items-center justify-center mb-4">
            <MessageSquareQuote size={26} />
          </div>
          <h3 className="text-base font-bold text-foreground mb-1.5">مفيش تقييمات لسه</h3>
          <p className="text-sm text-muted-foreground leading-relaxed max-w-sm mx-auto">
            أول ما عميل يقيّم منتج اشتراه، التقييم هيظهر هنا. التقييمات بتتقبل بس من طلبات
            حقيقية، ومفيش أي تقييم بيتضاف من عندنا.
          </p>
        </div>
      )}

      {!isLoading && !isError && reviews.length > 0 && shown.length === 0 && (
        <p className="text-sm font-bold text-muted-foreground py-6 text-center">
          مفيش تقييمات في القسم ده.
        </p>
      )}

      <ul className="space-y-3">
        {shown.map((review) => (
          <li key={review.id} className="bg-card border border-border rounded-2xl p-4">
            <div className="flex items-start gap-3">
              {review.productImage ? (
                <img
                  src={review.productImage}
                  alt=""
                  loading="lazy"
                  className="w-12 h-12 rounded-xl border border-border object-contain bg-white flex-shrink-0"
                />
              ) : (
                <span className="w-12 h-12 rounded-xl border border-border bg-muted flex-shrink-0" />
              )}

              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-foreground truncate">
                      {review.productName ?? review.sku}
                    </p>
                    <p className="text-[11px] text-muted-foreground tabular-price" dir="ltr">
                      {review.sku}
                      {review.orderReference ? ` · ${review.orderReference}` : ""}
                    </p>
                  </div>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                      review.status === "published"
                        ? "bg-success/10 text-success"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {review.status === "published" ? "ظاهر في المتجر" : "مخفي"}
                  </span>
                </div>

                <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                  <StarRating value={review.rating} size={13} />
                  <span className="text-[11px] font-bold text-foreground">
                    {review.authorName}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    · {formatReviewDate(review.createdAt)}
                  </span>
                </div>

                {review.body && (
                  <p className="text-sm text-foreground/90 leading-relaxed mt-2 whitespace-pre-line">
                    {review.body}
                  </p>
                )}

                {review.adminReply && replyFor !== review.id && (
                  <div className="mt-3 rounded-xl bg-primary/5 border border-primary/15 p-3">
                    <div className="text-[11px] font-bold text-primary mb-1">ردك</div>
                    <p className="text-xs text-foreground/90 leading-relaxed whitespace-pre-line">
                      {review.adminReply}
                    </p>
                  </div>
                )}

                {replyFor === review.id ? (
                  <div className="mt-3">
                    <textarea
                      rows={3}
                      value={replyText}
                      onChange={(event) => setReplyText(event.target.value)}
                      maxLength={1000}
                      placeholder="ردك هيظهر تحت التقييم في صفحة المنتج."
                      className="w-full border border-border rounded-xl px-3 py-2.5 bg-background outline-none text-sm leading-relaxed focus:border-primary focus:ring-2 focus:ring-primary/15"
                    />
                    <div className="flex items-center gap-2 mt-2">
                      <button
                        type="button"
                        onClick={() => void saveReply(review)}
                        disabled={reply.isPending}
                        className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-primary text-primary-foreground text-sm font-bold disabled:opacity-60"
                      >
                        {reply.isPending && <Loader2 size={14} className="animate-spin" />}
                        حفظ الرد
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReplyFor(null);
                          setReplyText("");
                        }}
                        className="min-h-[40px] px-4 rounded-xl border border-border bg-card text-sm font-bold"
                      >
                        إلغاء
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 mt-3 flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        setReplyFor(review.id);
                        setReplyText(review.adminReply ?? "");
                      }}
                      className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl border border-border bg-card text-xs font-bold"
                    >
                      <Reply size={14} />
                      {review.adminReply ? "تعديل الرد" : "رد"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void toggleStatus(review)}
                      disabled={status.isPending}
                      className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl border border-border bg-card text-xs font-bold disabled:opacity-60"
                    >
                      {review.status === "published" ? <EyeOff size={14} /> : <Eye size={14} />}
                      {review.status === "published" ? "إخفاء" : "إظهار"}
                    </button>
                    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Star size={11} /> {review.rating} من 5
                    </span>
                  </div>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>

      {reviews.length > 0 && (
        <p className="text-[11px] text-muted-foreground mt-4 text-center">
          {reviewCountLabel(reviews.length)} — الإخفاء بيشيل التقييم من صفحة المنتج ومن متوسط
          النجوم، والنص بيفضل زي ما العميل كتبه.
        </p>
      )}
    </div>
  );
};

export default ReviewsPanel;
