import { useEffect, useState } from "react";
import { AlertTriangle, ArrowLeft, Check, Undo2, X } from "lucide-react";
import { toast } from "sonner";
import {
  applyBulkEdit,
  DeskError,
  fetchDeskCategories,
  previewBulkEdit,
  undoBulkEdit,
  type BulkPreview,
  type BulkScope,
  type DeskCategory,
} from "@/lib/desk-api";
import {
  BULK_FIELDS,
  batchTooLarge,
  defaultChange,
  describeChange,
  fieldOption,
  formatBulkValue,
  needsTypedConfirm,
  OP_LABELS,
  validateChange,
  type BulkChange,
  type BulkFieldId,
} from "@/lib/bulk-edit";

interface Props {
  /** The list he is looking at, or the rows he ticked. */
  scope: BulkScope;
  /** How the batch describes its own reach, in his words. */
  scopeLabel: string;
  onClose: () => void;
  /** Called after a batch lands or is put back, so the list catches up. */
  onApplied: () => void;
  /** Tells the list which batch it may offer to put back once this closes. */
  onBatch: (batch: { id: string; changed: number } | null) => void;
}

function errorText(error: unknown, fallback: string): string {
  if (error instanceof DeskError) return error.message;
  return fallback;
}

const BulkEditPanel = ({ scope, scopeLabel, onClose, onApplied, onBatch }: Props) => {
  const [change, setChange] = useState<BulkChange>(defaultChange("price_egp"));
  const [categories, setCategories] = useState<DeskCategory[]>([]);
  const [preview, setPreview] = useState<BulkPreview | null>(null);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState<"form" | "preview" | "done">("form");
  const [batch, setBatch] = useState<{ id: string; changed: number } | null>(null);

  useEffect(() => {
    fetchDeskCategories()
      .then(setCategories)
      .catch(() => setCategories([]));
  }, []);

  const option = fieldOption(change.field);
  const problem = validateChange(change);

  const pickField = (field: BulkFieldId) => {
    setChange(defaultChange(field));
    setPreview(null);
  };

  const runPreview = async () => {
    const complaint = validateChange(change);
    if (complaint) {
      toast.error(complaint);
      return;
    }
    setBusy(true);
    try {
      const result = await previewBulkEdit(scope, [change]);
      setPreview(result);
      setTyped("");
      setStep("preview");
    } catch (error) {
      toast.error(errorText(error, "تعذر تجهيز المعاينة."));
    } finally {
      setBusy(false);
    }
  };

  const commit = async () => {
    if (!preview || preview.changed === 0 || preview.blocked > 0) return;
    if (needsTypedConfirm(preview.changed) && typed.trim() !== String(preview.changed)) return;
    setBusy(true);
    try {
      const result = await applyBulkEdit(scope, [change]);
      setBatch({ id: result.batchId ?? "", changed: result.changed });
      onBatch(result.batchId ? { id: result.batchId, changed: result.changed } : null);
      setStep("done");
      toast.success(
        result.changed === 0 ? "مفيش صف اتغير." : `${result.changed} صف اتغيروا.`,
      );
      onApplied();
    } catch (error) {
      toast.error(errorText(error, "تعذر تنفيذ الدفعة."));
    } finally {
      setBusy(false);
    }
  };

  const undo = async () => {
    if (!batch?.id) return;
    if (!window.confirm(`ترجّع ${batch.changed} صف زي ما كانوا قبل الدفعة؟`)) return;
    setBusy(true);
    try {
      const result = await undoBulkEdit(batch.id);
      toast.success(
        result.restored === 0
          ? "مفيش صف اترجع، يمكن اتعدل بعد كده."
          : `${result.restored} صف رجع زي ما كان.`,
      );
      setStep("form");
      setPreview(null);
      setBatch(null);
      onBatch(null);
      onApplied();
    } catch (error) {
      toast.error(errorText(error, "تعذر ترجيع الدفعة."));
    } finally {
      setBusy(false);
    }
  };

  const confirmNeeded = preview ? needsTypedConfirm(preview.changed) : false;
  const tooLarge = preview ? batchTooLarge(preview.changed) : false;
  const canCommit =
    Boolean(preview) &&
    preview!.changed > 0 &&
    preview!.blocked === 0 &&
    !tooLarge &&
    (!confirmNeeded || typed.trim() === String(preview!.changed));

  return (
    <div className="fixed inset-0 z-50 bg-foreground/40 flex items-end sm:items-center justify-center">
      <div className="bg-card w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border border-border max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 bg-card border-b border-border px-5 py-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-foreground">تعديل جماعي</h2>
            <p className="text-[11px] text-muted-foreground mt-0.5">{scopeLabel}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-11 h-11 sm:w-9 sm:h-9 rounded-xl border border-border flex items-center justify-center flex-shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        <div className="px-5 py-4 space-y-4">
          {step === "form" && (
            <>
              <div>
                <p className="text-sm font-bold mb-2">هتغير إيه؟</p>
                <div className="flex flex-wrap gap-2">
                  {BULK_FIELDS.map((field) => (
                    <button
                      key={field.id}
                      type="button"
                      onClick={() => pickField(field.id)}
                      aria-pressed={change.field === field.id}
                      className={`h-9 px-3 rounded-full border text-xs font-bold ${
                        change.field === field.id
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-card text-foreground border-border"
                      }`}
                    >
                      {field.label}
                    </button>
                  ))}
                </div>
              </div>

              {option.kind === "toggle" ? (
                <div>
                  <p className="text-sm font-bold mb-2">تعمل إيه؟</p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setChange({ ...change, op: "set", value: "false" })}
                      aria-pressed={change.value === "false"}
                      className={`flex-1 min-h-[46px] rounded-xl border text-sm font-bold ${
                        change.value === "false"
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-card border-border"
                      }`}
                    >
                      اخفيهم من المتجر
                    </button>
                    <button
                      type="button"
                      onClick={() => setChange({ ...change, op: "set", value: "true" })}
                      aria-pressed={change.value === "true"}
                      className={`flex-1 min-h-[46px] rounded-xl border text-sm font-bold ${
                        change.value === "true"
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-card border-border"
                      }`}
                    >
                      رجّعهم للظهور
                    </button>
                  </div>
                </div>
              ) : option.kind === "category" ? (
                <div>
                  <label htmlFor="bulk-category" className="block text-sm font-bold mb-2">
                    القسم
                  </label>
                  <select
                    id="bulk-category"
                    value={change.value ?? ""}
                    onChange={(e) => setChange({ ...change, op: "set", value: e.target.value })}
                    className="w-full min-h-[46px] border border-border rounded-xl px-3 bg-background outline-none focus:border-primary"
                  >
                    <option value="">اختار القسم</option>
                    {categories.map((category) => (
                      <option key={category.slug} value={category.slug}>
                        {category.name_ar}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <>
                  <div>
                    <p className="text-sm font-bold mb-2">تعمل إيه؟</p>
                    <div className="flex flex-wrap gap-2">
                      {option.ops.map((op) => (
                        <button
                          key={op}
                          type="button"
                          onClick={() => setChange({ ...change, op })}
                          aria-pressed={change.op === op}
                          className={`h-9 px-3 rounded-full border text-xs font-bold ${
                            change.op === op
                              ? "bg-primary text-primary-foreground border-primary"
                              : "bg-card text-foreground border-border"
                          }`}
                        >
                          {OP_LABELS[op]}
                        </button>
                      ))}
                    </div>
                  </div>

                  {change.op !== "clear" && (
                    <div>
                      <label htmlFor="bulk-value" className="block text-sm font-bold mb-2">
                        {option.kind === "text" ? "القيمة" : option.kind === "count" ? "الكمية" : "الرقم"}
                      </label>
                      <input
                        id="bulk-value"
                        value={change.value ?? ""}
                        onChange={(e) => setChange({ ...change, value: e.target.value })}
                        inputMode={option.kind === "text" ? "text" : "decimal"}
                        dir={option.kind === "text" ? "rtl" : "ltr"}
                        placeholder={option.kind === "text" ? "Anker، جراب..." : "0"}
                        className="w-full min-h-[46px] border border-border rounded-xl px-3 bg-background outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 tabular-price"
                      />
                    </div>
                  )}
                </>
              )}

              <div className="bg-muted/50 border border-border rounded-2xl p-3.5 text-[12px] text-muted-foreground">
                <p className="font-bold text-foreground mb-1">{describeChange(change, categories.find((c) => c.slug === change.value)?.name_ar)}</p>
                <p>
                  هيتحسب على {scopeLabel}. مش هيتكتب حاجة قبل ما تشوف المعاينة وتوافق.
                </p>
                {problem && <p className="text-destructive font-bold mt-1">{problem}</p>}
              </div>

              <button
                type="button"
                onClick={() => void runPreview()}
                disabled={busy || Boolean(problem)}
                className="w-full min-h-[48px] bg-primary text-primary-foreground font-bold rounded-xl disabled:opacity-60"
              >
                {busy ? "بيتحسب..." : "معاينة قبل التنفيذ"}
              </button>
            </>
          )}

          {step === "preview" && preview && (
            <>
              <div className="bg-card border border-border rounded-2xl p-4">
                <p className="text-[11px] text-muted-foreground">{scopeLabel}</p>
                <p className="text-2xl font-bold text-foreground tabular-price">
                  {preview.changed}{" "}
                  <span className="text-sm font-bold text-muted-foreground">
                    من {preview.scope} صف هيتغيروا
                  </span>
                </p>
                <p className="text-[11px] text-muted-foreground mt-1">
                  الصفوف اللي عندها القيمة دي بالفعل مش هتتلمس ومش محسوبة.
                </p>
                <p className="text-sm font-bold text-foreground mt-2">{describeChange(change, categories.find((c) => c.slug === change.value)?.name_ar)}</p>
              </div>

              {preview.blocked > 0 && (
                <div className="bg-destructive/10 border border-destructive/25 rounded-2xl p-3.5 text-sm font-bold text-destructive">
                  {preview.blocked} صف السعر هينزل تحت الصفر. الدفعة دي مش هتتنفذ؛ عدّل الرقم.
                </div>
              )}

              {tooLarge && (
                <div className="bg-destructive/10 border border-destructive/25 rounded-2xl p-3.5 text-sm font-bold text-destructive">
                  الدفعة أكبر من {10000} صف. ضيّق الفلتر أو حدد صفوف بعينها.
                </div>
              )}

              {preview.bigMove && (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 text-sm font-bold text-amber-900 flex items-start gap-2">
                  <AlertTriangle size={16} className="mt-0.5 flex-shrink-0" />
                  فيه صفوف السعر بيتغير فيها بأكتر من النص. راجعها تحت.
                </div>
              )}

              <div>
                <p className="text-sm font-bold mb-2">أول {preview.sample.length} صف</p>
                <div className="space-y-2">
                  {preview.sample.map((row) => (
                    <div key={row.sku} className="border border-border rounded-xl p-2.5">
                      <p className="text-[11px] text-muted-foreground tabular-price" dir="ltr">
                        {row.sku}
                      </p>
                      <p className="text-xs font-bold text-foreground line-clamp-1">
                        {row.name_ar || row.sku}
                      </p>
                      <div className="flex flex-wrap gap-x-2 gap-y-1 mt-1">
                        {row.fields.map((field) => (
                          <span
                            key={field.field}
                            className="text-[11px] text-muted-foreground tabular-price"
                            dir="ltr"
                          >
                            {formatBulkValue(field.field as BulkFieldId, field.old)} →{" "}
                            <span className="font-bold text-foreground">
                              {formatBulkValue(field.field as BulkFieldId, field.new)}
                            </span>
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                  {preview.sample.length === 0 && (
                    <p className="text-xs text-muted-foreground">مفيش صف هيتغير.</p>
                  )}
                </div>
              </div>

              {confirmNeeded && (
                <div>
                  <label htmlFor="bulk-confirm" className="block text-sm font-bold mb-2">
                    اكتب عدد الصفوف ({preview.changed}) عشان تأكد
                  </label>
                  <input
                    id="bulk-confirm"
                    value={typed}
                    onChange={(e) => setTyped(e.target.value)}
                    inputMode="numeric"
                    dir="ltr"
                    className="w-full min-h-[46px] border border-border rounded-xl px-3 bg-background outline-none focus:border-primary tabular-price text-center font-bold"
                  />
                </div>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void commit()}
                  disabled={busy || !canCommit}
                  className="flex-1 min-h-[48px] bg-primary text-primary-foreground font-bold rounded-xl disabled:opacity-50"
                >
                  {busy ? "بيتنفذ..." : `نفّذ على ${preview.changed} صف`}
                </button>
                <button
                  type="button"
                  onClick={() => setStep("form")}
                  className="min-h-[48px] px-4 rounded-xl border border-border bg-card text-sm font-bold inline-flex items-center gap-1.5"
                >
                  <ArrowLeft size={14} /> رجوع
                </button>
              </div>
            </>
          )}

          {step === "done" && batch && (
            <>
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-start gap-2">
                <Check size={18} className="text-emerald-700 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-sm font-bold text-emerald-900">
                    {batch.changed} صف اتغيروا.
                  </p>
                  <p className="text-[11px] text-emerald-800 mt-0.5">
                    كل صف فيهم مسجل في سجل التعديلات بالدفعة دي.
                  </p>
                </div>
              </div>
              {batch.id && (
                <button
                  type="button"
                  onClick={() => void undo()}
                  disabled={busy}
                  className="w-full min-h-[48px] border border-border bg-card rounded-xl text-sm font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                >
                  <Undo2 size={15} /> رجّع الدفعة زي ما كانت
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[48px] bg-primary text-primary-foreground font-bold rounded-xl"
              >
                خلصت
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default BulkEditPanel;
