import { useCallback, useEffect, useState } from "react";
import { BarChart3, Loader2, MapPin, Package } from "lucide-react";
import { formatPrice } from "@/lib/catalog";
import { DeskError, fetchDeskSales, type DeskSales } from "@/lib/desk-api";
import { countedNoun, PIECE_FORMS } from "@/lib/arabic";

/**
 * The numbers behind the day strip: the week, the month, the governorates the
 * orders come from, and what actually sells. Cancelled orders are left out.
 */

const SalesPanel = () => {
  const [sales, setSales] = useState<DeskSales | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setSales(await fetchDeskSales());
      setError("");
    } catch (err) {
      setError(err instanceof DeskError ? err.message : "تعذر تحميل الأرقام.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <p className="text-center text-xs text-muted-foreground py-8 flex items-center justify-center gap-1.5">
        <Loader2 size={14} className="animate-spin" /> بنجمع الأرقام...
      </p>
    );
  }

  if (error) {
    return (
      <div className="bg-destructive/10 border border-destructive/25 rounded-2xl p-4 text-sm font-bold text-destructive">
        {error}
      </div>
    );
  }

  const blocks = [
    { label: "آخر ٧ أيام", orders: sales?.weekOrders ?? 0, value: sales?.weekValue ?? 0 },
    { label: "الشهر ده", orders: sales?.monthOrders ?? 0, value: sales?.monthValue ?? 0 },
    { label: "من الأول خالص", orders: sales?.allOrders ?? 0, value: sales?.allValue ?? 0 },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {blocks.map((block) => (
          <div key={block.label} className="bg-card border border-border rounded-2xl p-3.5">
            <span className="text-xs text-muted-foreground block">{block.label}</span>
            <span className="text-xl font-bold text-primary tabular-price block mt-1">
              {formatPrice(block.value)}
            </span>
            <span className="text-[11px] text-muted-foreground tabular-price">
              {block.orders} طلب
            </span>
          </div>
        ))}
      </div>

      <div className="bg-card border border-border rounded-2xl p-4">
        <p className="text-sm font-bold mb-3 flex items-center gap-1.5">
          <Package size={14} /> الأكثر مبيعاً
        </p>
        {(sales?.topProducts.length ?? 0) === 0 ? (
          <p className="text-xs text-muted-foreground">لسه مفيش مبيعات.</p>
        ) : (
          <ul className="space-y-2">
            {sales?.topProducts.map((row, index) => (
              <li key={row.sku} className="flex items-center justify-between gap-3 text-sm">
                <span className="font-semibold text-foreground leading-snug">
                  <span className="text-muted-foreground tabular-price">{index + 1}. </span>
                  {row.name}
                  <span className="text-[11px] text-muted-foreground tabular-price" dir="ltr">
                    {" "}
                    {row.sku}
                  </span>
                </span>
                <span className="text-left flex-shrink-0">
                  <span className="font-bold tabular-price block">{countedNoun(row.quantity, PIECE_FORMS)}</span>
                  <span className="text-[11px] text-muted-foreground tabular-price">
                    {formatPrice(row.value)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="bg-card border border-border rounded-2xl p-4">
        <p className="text-sm font-bold mb-3 flex items-center gap-1.5">
          <MapPin size={14} /> الطلبات حسب المحافظة
        </p>
        {(sales?.governorates.length ?? 0) === 0 ? (
          <p className="text-xs text-muted-foreground">لسه مفيش طلبات.</p>
        ) : (
          <ul className="space-y-1.5">
            {sales?.governorates.map((row) => (
              <li key={row.governorate} className="flex items-center justify-between text-sm">
                <span className="font-semibold text-foreground">{row.governorate}</span>
                <span className="text-xs text-muted-foreground tabular-price">
                  {row.orders} طلب · {formatPrice(row.value)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="text-[11px] text-muted-foreground text-center flex items-center justify-center gap-1.5">
        <BarChart3 size={12} /> الأرقام من الطلبات المسجلة، والطلبات الملغية مش محسوبة.
      </p>
    </div>
  );
};

export default SalesPanel;
