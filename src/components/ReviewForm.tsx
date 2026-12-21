import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, Lock } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StarPicker } from "@/components/StarRating";
import { useSubmitReview } from "@/hooks/useReviews";
import {
  REVIEW_BODY_MAX,
  normalizeOrderReference,
  reviewErrorMessage,
  validateReviewDraft,
  type ReviewDraftErrors,
} from "@/lib/reviews";
import type { ReviewDraft } from "@/types/reviews";

interface ReviewFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sku: string;
  productName: string;
}

const EMPTY: ReviewDraft = { reference: "", phone: "", rating: 0, body: "" };

/**
 * The review form.
 *
 * There is no free posting: the customer proves the purchase with the order
 * number and the mobile number it was placed with, and the database checks
 * both against the real order before a review exists. That is why the form
 * asks for them, and why the small print says so instead of hiding it.
 */
const ReviewForm = ({ open, onOpenChange, sku, productName }: ReviewFormProps) => {
  const [draft, setDraft] = useState<ReviewDraft>(EMPTY);
  const [errors, setErrors] = useState<ReviewDraftErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [resultStatus, setResultStatus] = useState<"pending" | "published">("pending");
  const mutation = useSubmitReview(sku);

  // A reopened form starts clean: no leftovers from the last attempt.
  useEffect(() => {
    if (!open) return;
    setDraft(EMPTY);
    setErrors({});
    setServerError(null);
    setDone(false);
    mutation.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, sku]);

  const update = (patch: Partial<ReviewDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setServerError(null);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const found = validateReviewDraft(draft);
    setErrors(found);
    setServerError(null);
    if (Object.keys(found).length > 0) return;

    const result = await mutation.mutateAsync({
      ...draft,
      reference: normalizeOrderReference(draft.reference),
    });
    if (result.ok) {
      setResultStatus(result.status === "published" ? "published" : "pending");
      setDone(true);
      return;
    }
    setServerError(reviewErrorMessage(result.code));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto" dir="rtl">
        {done ? (
          <div className="py-4 text-center">
            <div className="w-14 h-14 rounded-2xl bg-success/10 text-success mx-auto flex items-center justify-center mb-4">
              <CheckCircle2 size={28} />
            </div>
            <DialogTitle className="text-lg font-bold text-foreground mb-1">
              {resultStatus === "published" ? "تم نشر تقييمك" : "تم إرسال تقييمك"}
            </DialogTitle>
            <p className="text-sm text-muted-foreground leading-relaxed mb-5">
              {resultStatus === "published"
                ? "شكراً على وقتك — التقييم بقى ظاهر على صفحة المنتج."
                : "شكراً على وقتك — التقييم وصلنا وهينشر على صفحة المنتج بعد مراجعة المتجر."}
            </p>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="w-full min-h-[48px] rounded-xl bg-primary text-primary-foreground font-bold"
            >
              تمام
            </button>
          </div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="text-lg font-bold text-foreground">قيّم المنتج</DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
                <span className="font-bold text-foreground">{productName}</span>
                <br />
                بنطابق رقم الطلب والموبايل عشان التقييم يطلع من عميل اشترى المنتج فعلاً.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSubmit} className="space-y-4 mt-2" noValidate>
              <div>
                <label htmlFor="review-reference" className="block text-sm font-bold mb-1.5">
                  رقم الطلب
                </label>
                <input
                  id="review-reference"
                  type="text"
                  dir="ltr"
                  inputMode="text"
                  autoComplete="off"
                  placeholder="MM-481322"
                  value={draft.reference}
                  onChange={(event) => update({ reference: event.target.value })}
                  aria-invalid={Boolean(errors.reference)}
                  className={`w-full h-12 border rounded-xl px-4 bg-background outline-none text-left tabular-price focus:ring-2 focus:ring-primary/15 ${
                    errors.reference ? "border-destructive" : "border-border focus:border-primary"
                  }`}
                />
                {errors.reference ? (
                  <p className="text-xs font-semibold text-destructive mt-1">{errors.reference}</p>
                ) : (
                  <p className="text-[11px] text-muted-foreground mt-1">
                    رقم الطلب زي MM-481322، في رسالة تأكيد الطلب اللي وصلك على واتساب.
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="review-phone" className="block text-sm font-bold mb-1.5">
                  رقم الموبايل اللي طلبت بيه
                </label>
                <input
                  id="review-phone"
                  type="tel"
                  dir="ltr"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="01012345678"
                  value={draft.phone}
                  onChange={(event) => update({ phone: event.target.value })}
                  aria-invalid={Boolean(errors.phone)}
                  className={`w-full h-12 border rounded-xl px-4 bg-background outline-none text-left tabular-price focus:ring-2 focus:ring-primary/15 ${
                    errors.phone ? "border-destructive" : "border-border focus:border-primary"
                  }`}
                />
                {errors.phone && (
                  <p className="text-xs font-semibold text-destructive mt-1">{errors.phone}</p>
                )}
              </div>

              <div>
                <span className="block text-sm font-bold mb-1.5">تقييمك</span>
                <div className="flex items-center gap-3">
                  <StarPicker value={draft.rating} onChange={(rating) => update({ rating })} />
                  <span className="text-xs font-bold text-muted-foreground">
                    {draft.rating > 0 ? `${draft.rating} من 5` : "اختار النجوم"}
                  </span>
                </div>
                {errors.rating && (
                  <p className="text-xs font-semibold text-destructive mt-1">{errors.rating}</p>
                )}
              </div>

              <div>
                <label htmlFor="review-body" className="block text-sm font-bold mb-1.5">
                  رأيك في المنتج <span className="text-muted-foreground font-semibold">(اختياري)</span>
                </label>
                <textarea
                  id="review-body"
                  rows={4}
                  maxLength={REVIEW_BODY_MAX}
                  placeholder="الخامة، المقاس، التغليف، أو أي حاجة تساعد اللي هيشتري بعده."
                  value={draft.body}
                  onChange={(event) => update({ body: event.target.value })}
                  aria-invalid={Boolean(errors.body)}
                  className={`w-full border rounded-xl px-4 py-3 bg-background outline-none text-sm leading-relaxed resize-y focus:ring-2 focus:ring-primary/15 ${
                    errors.body ? "border-destructive" : "border-border focus:border-primary"
                  }`}
                />
                <div className="flex items-center justify-between mt-1">
                  {errors.body ? (
                    <p className="text-xs font-semibold text-destructive">{errors.body}</p>
                  ) : (
                    <span />
                  )}
                  <span className="text-[11px] text-muted-foreground tabular-price" dir="ltr">
                    {draft.body.length} / {REVIEW_BODY_MAX}
                  </span>
                </div>
              </div>

              {serverError && (
                <div className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3">
                  <AlertTriangle size={16} className="text-destructive mt-0.5 flex-shrink-0" />
                  <p className="text-xs font-semibold text-destructive leading-relaxed">{serverError}</p>
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={mutation.isPending}
                  className="flex-1 min-h-[48px] rounded-xl bg-primary text-primary-foreground font-bold disabled:opacity-60 flex items-center justify-center gap-2"
                >
                  {mutation.isPending && <Loader2 size={16} className="animate-spin" />}
                  {mutation.isPending ? "بنرسل..." : "انشر التقييم"}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenChange(false)}
                  className="min-h-[48px] px-4 rounded-xl border border-border bg-card font-bold text-sm"
                >
                  إلغاء
                </button>
              </div>

              <p className="flex items-start gap-1.5 text-[11px] text-muted-foreground leading-relaxed">
                <Lock size={12} className="mt-0.5 flex-shrink-0" />
                بنستخدم رقم الموبايل بس للتأكد إنك اشتريت المنتج. مش بننشر رقمك ولا بياناتك،
                واسمك بيظهر مختصر (زي: أحمد م.).
              </p>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default ReviewForm;
