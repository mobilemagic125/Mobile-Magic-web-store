import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, Save, Truck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { EGYPT_GOVERNORATES } from "@/lib/catalog";

/**
 * Shipping per governorate: the courier's price for each place the shop
 * delivers to, edited here and read by the shop.
 *
 * An empty price is a real state. The shop then tells the customer the shipping
 * will be confirmed with the shop, and the order is saved with no shipping
 * amount. Nothing falls back to a default fee.
 */

interface RateRow {
  governorate_id: string;
  fee_egp: number | null;
  is_active: boolean;
}

const ShippingPanel = ({ onChanged }: { onChanged?: () => void }) => {
  const [rows, setRows] = useState<Record<string, RateRow>>({});
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("shipping_rates")
      .select("governorate_id, fee_egp, is_active");
    if (error) {
      toast.error("تعذر تحميل أسعار الشحن.");
      setRows({});
    } else {
      const next: Record<string, RateRow> = {};
      const nextDraft: Record<string, string> = {};
      (data ?? []).forEach((r) => {
        const row = r as RateRow;
        next[row.governorate_id] = row;
        nextDraft[row.governorate_id] = row.fee_egp === null ? "" : String(row.fee_egp);
      });
      setRows(next);
      setDraft(nextDraft);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const missing = useMemo(
    () => EGYPT_GOVERNORATES.filter((g) => rows[g.id] && rows[g.id].fee_egp === null).length,
    [rows],
  );

  const save = async (governorateId: string, patch: { fee?: string; isActive?: boolean }) => {
    const current = rows[governorateId];
    if (!current) return;
    const raw = patch.fee !== undefined ? patch.fee.trim() : draft[governorateId] ?? "";
    let fee: number | null = null;
    if (raw !== "") {
      const parsed = Number(raw);
      if (!Number.isFinite(parsed) || parsed < 0) {
        toast.error("السعر لازم يكون رقم صفر أو أكبر.");
        return;
      }
      fee = Math.round(parsed * 100) / 100;
    }
    const isActive = patch.isActive !== undefined ? patch.isActive : current.is_active;
    setSavingId(governorateId);
    const { error } = await supabase
      .from("shipping_rates")
      .update({ fee_egp: fee, is_active: isActive, updated_at: new Date().toISOString() })
      .eq("governorate_id", governorateId);
    setSavingId(null);
    if (error) {
      toast.error("تعذر حفظ السعر.");
      return;
    }
    setRows((prev) => ({ ...prev, [governorateId]: { ...current, fee_egp: fee, is_active: isActive } }));
    setDraft((prev) => ({ ...prev, [governorateId]: fee === null ? "" : String(fee) }));
    toast.success("السعر اتحفظ.");
    onChanged?.();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
        <Loader2 size={16} className="animate-spin" /> بتحميل أسعار الشحن...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-card border border-border rounded-2xl p-4">
        <div className="flex items-center gap-2 mb-1">
          <Truck size={16} className="text-primary" />
          <h2 className="font-extrabold text-foreground">الشحن حسب المحافظة</h2>
        </div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          اكتب سعر الشحن اللي بتاخده شركة الشحن لكل محافظة. المحافظة اللي من غير سعر، الطلب
          بيتبعت عادي والعميل بيقرا إن الشحن هيتأكد مع المتجر، والطلب بيتسجل من غير مبلغ شحن.
        </p>
        {missing > 0 && (
          <p className="text-xs font-bold text-amber-600 mt-2">
            {missing} محافظة لسه من غير سعر.
          </p>
        )}
      </div>

      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        {EGYPT_GOVERNORATES.map((gov, index) => {
          const row = rows[gov.id];
          const feeValue = draft[gov.id] ?? "";
          const changed = row ? feeValue !== (row.fee_egp === null ? "" : String(row.fee_egp)) : false;
          return (
            <div
              key={gov.id}
              className={`flex items-center gap-3 px-4 py-3 ${
                index === 0 ? "" : "border-t border-border"
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="font-bold text-sm text-foreground truncate">{gov.name}</div>
                <div className="text-[11px] text-muted-foreground">{gov.deliveryEstimate}</div>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="0.5"
                  value={feeValue}
                  placeholder="من غير سعر"
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, [gov.id]: e.target.value }))
                  }
                  className="w-24 h-9 px-2 rounded-xl border border-border bg-background text-sm font-bold text-foreground tabular-price text-center"
                />
                <span className="text-xs text-muted-foreground">ج.م</span>
              </div>
              <button
                type="button"
                onClick={() => void save(gov.id, {})}
                disabled={!changed || savingId === gov.id}
                className="h-9 px-3 rounded-xl border border-border bg-card text-xs font-bold inline-flex items-center gap-1 disabled:opacity-40"
              >
                {savingId === gov.id ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <Save size={13} />
                )}
                حفظ
              </button>
              <button
                type="button"
                onClick={() => void save(gov.id, { isActive: !row?.is_active })}
                disabled={savingId === gov.id}
                className={`h-9 px-2.5 rounded-xl border text-[11px] font-bold ${
                  row?.is_active
                    ? "border-success/30 bg-success/10 text-success"
                    : "border-border bg-muted text-muted-foreground"
                }`}
              >
                {row?.is_active ? "متاح" : "موقوف"}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ShippingPanel;
