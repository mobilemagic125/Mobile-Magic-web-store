import { useEffect, useMemo, useState } from "react";
import { Minus, Plus, Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { formatPrice } from "@/lib/catalog";
import type { OrderRow } from "@/lib/orders-desk";
import {
  draftChanges,
  draftFromOrder,
  draftProblem,
  draftSubtotal,
  draftTotal,
  type OrderDraft,
  type OrderDraftItem,
} from "@/lib/order-edit";
import {
  DeskError,
  fetchOrderEdits,
  saveOrderEdit,
  searchDeskProducts,
  type DeskProduct,
  type OrderEditRow,
} from "@/lib/desk-api";

/**
 * The order, open for changes.
 *
 * He edits what the customer told him on the phone: the details, the shipping
 * fee and the lines. Before he commits it the sheet says exactly what will
 * change, and the database refuses anything that would sell stock the shop does
 * not have.
 */

interface Props {
  order: OrderRow;
  onClose: () => void;
  onSaved: () => void;
}

const inputClass =
  "w-full h-11 border border-border rounded-xl px-3 bg-background outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 text-sm";

const OrderEditSheet = ({ order, onClose, onSaved }: Props) => {
  const [draft, setDraft] = useState<OrderDraft>(() => draftFromOrder(order));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [term, setTerm] = useState("");
  const [results, setResults] = useState<DeskProduct[]>([]);
  const [searching, setSearching] = useState(false);
  const [edits, setEdits] = useState<OrderEditRow[]>([]);

  useEffect(() => {
    let active = true;
    fetchOrderEdits(order.id)
      .then((rows) => {
        if (active) setEdits(rows);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [order.id]);

  const patch = (fields: Partial<OrderDraft>) => setDraft((current) => ({ ...current, ...fields }));

  const setQuantity = (sku: string, quantity: number) =>
    setDraft((current) => ({
      ...current,
      items: current.items.map((item) =>
        item.sku === sku ? { ...item, quantity: Math.max(1, Math.round(quantity) || 1) } : item,
      ),
    }));

  const removeItem = (sku: string) =>
    setDraft((current) => ({ ...current, items: current.items.filter((item) => item.sku !== sku) }));

  const addItem = (product: DeskProduct) => {
    if (draft.items.some((item) => item.sku === product.sku)) {
      toast.error("المنتج ده موجود في الطلب. غيّر كميته بدل ما تضيفه تاني.");
      return;
    }
    const item: OrderDraftItem = {
      sku: product.sku,
      name: product.name_ar ?? product.sku,
      quantity: 1,
      unitPrice: Number(product.price_egp ?? 0),
    };
    setDraft((current) => ({ ...current, items: [...current.items, item] }));
    setTerm("");
    setResults([]);
  };

  const runSearch = async (value: string) => {
    setTerm(value);
    if (value.trim().length < 2) {
      setResults([]);
      return;
    }
    setSearching(true);
    try {
      setResults((await searchDeskProducts(value.trim(), null, 6)).slice(0, 6));
    } catch {
      setResults([]);
    } finally {
      setSearching(false);
    }
  };

  const changes = useMemo(() => draftChanges(order, draft), [order, draft]);
  const subtotal = draftSubtotal(draft);
  const total = draftTotal(draft);

  const save = async () => {
    const problem = draftProblem(draft);
    if (problem) {
      setError(problem);
      return;
    }
    if (changes.length === 0) {
      toast.error("مفيش أي تغيير في الطلب.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const result = await saveOrderEdit(order.id, draft);
      toast.success(
        `الطلب ${order.reference} اتعدّل — الإجمالي بقى ${formatPrice(result.total)}.`,
      );
      onSaved();
      onClose();
    } catch (caught) {
      setError(caught instanceof DeskError ? caught.message : "تعذر حفظ التعديل. جرّب تاني.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-foreground/40 flex items-start justify-center overflow-y-auto p-0 sm:p-6">
      <div className="bg-card w-full sm:max-w-lg rounded-none sm:rounded-3xl border border-border my-0 sm:my-4">
        <div className="sticky top-0 z-10 bg-card border-b border-border px-4 py-3 flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-foreground">تعديل الطلب {order.reference}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-11 h-11 sm:w-10 sm:h-10 rounded-xl border border-border flex items-center justify-center"
          >
            <X size={16} />
          </button>
        </div>

        <div className="px-4 py-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-bold text-muted-foreground block mb-1">الاسم</span>
              <input
                value={draft.customerName}
                onChange={(e) => patch({ customerName: e.target.value })}
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-muted-foreground block mb-1">الموبايل</span>
              <input
                value={draft.customerPhone}
                onChange={(e) => patch({ customerPhone: e.target.value })}
                dir="ltr"
                inputMode="tel"
                className={`${inputClass} text-left`}
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-muted-foreground block mb-1">
                موبايل بديل
              </span>
              <input
                value={draft.altPhone}
                onChange={(e) => patch({ altPhone: e.target.value })}
                dir="ltr"
                inputMode="tel"
                className={`${inputClass} text-left`}
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-muted-foreground block mb-1">المحافظة</span>
              <input
                value={draft.governorate}
                onChange={(e) => patch({ governorate: e.target.value })}
                className={inputClass}
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="text-xs font-bold text-muted-foreground block mb-1">العنوان</span>
              <input
                value={draft.address}
                onChange={(e) => patch({ address: e.target.value })}
                className={inputClass}
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="text-xs font-bold text-muted-foreground block mb-1">ملاحظات</span>
              <input
                value={draft.notes}
                onChange={(e) => patch({ notes: e.target.value })}
                className={inputClass}
              />
            </label>
          </div>

          <div>
            <span className="text-xs font-bold text-muted-foreground block mb-1.5">
              المنتجات
            </span>
            <div className="space-y-2">
              {draft.items.map((item) => (
                <div
                  key={item.sku}
                  className="flex items-center justify-between gap-2 bg-muted/50 rounded-xl p-2.5"
                >
                  <div className="min-w-0">
                    <span className="text-sm font-semibold text-foreground block leading-snug">
                      {item.name}
                    </span>
                    <span className="text-[11px] text-muted-foreground tabular-price" dir="ltr">
                      {item.sku} · {formatPrice(item.unitPrice)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button
                      type="button"
                      aria-label={`تقليل كمية ${item.name}`}
                      onClick={() => setQuantity(item.sku, item.quantity - 1)}
                      className="w-9 h-9 rounded-lg border border-border bg-card flex items-center justify-center"
                    >
                      <Minus size={14} />
                    </button>
                    <input
                      value={item.quantity}
                      onChange={(e) => setQuantity(item.sku, Number(e.target.value))}
                      inputMode="numeric"
                      aria-label={`كمية ${item.name}`}
                      className="w-12 h-9 text-center border border-border rounded-lg bg-background tabular-price"
                    />
                    <button
                      type="button"
                      aria-label={`زيادة كمية ${item.name}`}
                      onClick={() => setQuantity(item.sku, item.quantity + 1)}
                      className="w-9 h-9 rounded-lg border border-border bg-card flex items-center justify-center"
                    >
                      <Plus size={14} />
                    </button>
                    <button
                      type="button"
                      aria-label={`حذف ${item.name}`}
                      onClick={() => removeItem(item.sku)}
                      className="w-9 h-9 rounded-lg border border-border bg-card flex items-center justify-center text-destructive"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-2 relative">
              <Search
                size={15}
                className="absolute top-1/2 -translate-y-1/2 right-3 text-muted-foreground"
              />
              <input
                value={term}
                onChange={(e) => void runSearch(e.target.value)}
                placeholder="أضف منتج: ابحث بالكود أو الاسم"
                className={`${inputClass} pr-9`}
              />
            </div>
            {searching && <p className="text-[11px] text-muted-foreground mt-1">بيدور...</p>}
            {results.length > 0 && (
              <div className="mt-1.5 border border-border rounded-xl divide-y divide-border overflow-hidden">
                {results.map((product) => (
                  <button
                    key={product.sku}
                    type="button"
                    onClick={() => addItem(product)}
                    className="w-full text-right px-3 py-2 hover:bg-muted/60 flex items-center justify-between gap-2"
                  >
                    <span className="min-w-0">
                      <span className="text-sm font-semibold text-foreground block leading-snug truncate">
                        {product.name_ar ?? product.sku}
                      </span>
                      <span className="text-[11px] text-muted-foreground tabular-price" dir="ltr">
                        {product.sku} · مخزون {product.stock}
                      </span>
                    </span>
                    <span className="text-sm font-bold text-primary tabular-price flex-shrink-0">
                      {formatPrice(Number(product.price_egp ?? 0))}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-bold text-muted-foreground block mb-1">
                الشحن (فاضي = يتأكد مع المتجر)
              </span>
              <input
                value={draft.shipping}
                onChange={(e) => patch({ shipping: e.target.value })}
                inputMode="decimal"
                className={`${inputClass} tabular-price`}
              />
            </label>
            <div className="bg-muted/50 rounded-xl p-3">
              <span className="text-xs text-muted-foreground block">الإجمالي الجديد</span>
              <span className="text-lg font-bold text-primary tabular-price">
                {formatPrice(total)}
              </span>
              <span className="text-[11px] text-muted-foreground block tabular-price">
                منتجات {formatPrice(subtotal)}
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-border p-3">
            <span className="text-xs font-bold text-muted-foreground block mb-1">
              اللي هيتغير
            </span>
            {changes.length === 0 ? (
              <span className="text-sm font-semibold text-foreground">مفيش تغيير لسه.</span>
            ) : (
              <span className="text-sm font-semibold text-foreground">{changes.join(" · ")}</span>
            )}
          </div>

          {error && (
            <p className="text-xs font-bold text-destructive bg-destructive/10 border border-destructive/25 rounded-xl p-2.5">
              {error}
            </p>
          )}

          {edits.length > 0 && (
            <div className="text-[11px] text-muted-foreground">
              <span className="font-bold block mb-1">آخر تعديلات على الطلب</span>
              {edits.slice(0, 3).map((row) => (
                <span key={row.id} className="block">
                  {row.field}: {row.old_value || "—"} ← {row.new_value || "—"}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="sticky bottom-0 bg-card border-t border-border px-4 py-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => void save()}
            disabled={saving}
            className="flex-1 h-12 rounded-xl bg-primary text-primary-foreground text-sm font-bold disabled:opacity-70"
          >
            {saving ? "بيتحفظ..." : "حفظ التعديل"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-12 px-4 rounded-xl border border-border bg-card text-sm font-bold"
          >
            إلغاء
          </button>
        </div>
      </div>
    </div>
  );
};

export default OrderEditSheet;
