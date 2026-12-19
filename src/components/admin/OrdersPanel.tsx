import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BadgeCheck,
  CheckCircle2,
  Download,
  MessageCircle,
  PackageCheck,
  Pencil,
  Phone,
  Printer,
  RefreshCw,
  Search,
  ShieldAlert,
  Undo2,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatPrice } from "@/lib/catalog";
import { toast } from "sonner";
import OrderDetail from "@/components/admin/OrderDetail";
import OrderEditSheet from "@/components/admin/OrderEditSheet";
import { customerWhatsAppLink } from "@/lib/phone";
import {
  DeskError,
  putReturnBackInStock,
  takeReturnStockOutAgain,
} from "@/lib/desk-api";
import { downloadCourierCsv, shippableOrders } from "@/lib/courier-export";
import {
  filterOrders,
  ORDER_RANGES,
  ORDER_STATUSES,
  orderUnits,
  returnStockDoneMessage,
  returnStockIsBack,
  returnStockUndoneMessage,
  returnWaitsForStock,
  statusChangeMessage,
  statusError,
  statusLabel,
  type OrderRange,
  type OrderRow,
} from "@/lib/orders-desk";

/**
 * Orders as they arrived, newest first.
 *
 * The page reads through the anon key, so the database decides what it can see:
 * `orders` and `order_items` only allow a signed-in user whose email is the shop
 * owner's. Nobody else, signed in or not, gets a single row.
 */

const STATUS_STYLES: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800 border-amber-200",
  confirmed: "bg-blue-100 text-blue-800 border-blue-200",
  fulfilled: "bg-emerald-100 text-emerald-800 border-emerald-200",
  returned: "bg-orange-100 text-orange-800 border-orange-200",
  canceled: "bg-rose-100 text-rose-800 border-rose-200",
};

function formatWhen(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("ar-EG", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Cairo",
  });
}



interface Props {
  onChanged: () => void;
  /** Bumped by the desk when an order arrives, so the list reloads itself. */
  refreshSignal?: number;
}

const OrdersPanel = ({ onChanged, refreshSignal }: Props) => {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [term, setTerm] = useState("");
  const [range, setRange] = useState<OrderRange>("all");
  const [openOrder, setOpenOrder] = useState<OrderRow | null>(null);
  const [editingOrder, setEditingOrder] = useState<OrderRow | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [stockBusyId, setStockBusyId] = useState<string | null>(null);
  // A stock move waits for one more tap, inside the card, so a thumb on a
  // scrolling list cannot put units on the shelf by accident.
  const [confirming, setConfirming] = useState<{ id: string; action: "back" | "out" } | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    const { data, error } = await supabase
      .from("orders")
      .select(
        "id,reference,status,payment_method,customer_name,customer_phone,alt_phone,governorate,address,notes,subtotal_egp,shipping_egp,total_egp,created_at,stock_restored,stock_back_at,order_items(id,sku,name_snapshot,quantity,unit_price_egp)",
      )
      .order("created_at", { ascending: false })
      .limit(200);

    if (error) {
      setLoadError(
        error.code === "42501" || /permission|policy/i.test(error.message)
          ? "الحساب ده مش مسموح له يشوف الطلبات."
          : `تعذر تحميل الطلبات: ${error.message}`,
      );
      setOrders([]);
    } else {
      setOrders((data ?? []) as unknown as OrderRow[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  // The first load above is the mount; this only reloads when the desk says an
  // order came in.
  const lastSignal = useRef(refreshSignal);
  useEffect(() => {
    if (refreshSignal === undefined || refreshSignal === lastSignal.current) return;
    lastSignal.current = refreshSignal;
    void loadOrders();
  }, [refreshSignal, loadOrders]);

  const changeStatus = async (order: OrderRow, status: string) => {
    setUpdatingId(order.id);
    const { error } = await supabase.from("orders").update({ status }).eq("id", order.id);
    setUpdatingId(null);
    if (error) {
      toast.error(statusError(error.message));
      return;
    }
    // Leaving a return that had its pieces put back takes them off the shelf
    // again, so the card stops saying they are in stock.
    // A cancellation keeps the units on the shelf (a cancelled order's goods
    // are back); only a move to a live status takes them off again.
    const stockLeaves =
      order.status === "returned" &&
      status !== "returned" &&
      status !== "canceled" &&
      order.stock_restored;
    setOrders((current) =>
      current.map((row) =>
        row.id === order.id
          ? {
              ...row,
              status,
              stock_restored: stockLeaves ? false : row.stock_restored,
              stock_back_at: stockLeaves ? null : row.stock_back_at,
            }
          : row,
      ),
    );
    toast.success(
      statusChangeMessage(order.reference, status) +
        (stockLeaves ? " والقطع اتشالت من المخزون تاني." : ""),
    );
    onChanged();
  };

  // The pieces came back in his hand and he has checked them: put them on the
  // shelf, once, and say exactly what moved.
  const putReturnBack = async (order: OrderRow) => {
    setConfirming(null);
    setStockBusyId(order.id);
    try {
      const result = await putReturnBackInStock(order.id);
      toast.success(returnStockDoneMessage(result.units, result.lines, result.linesTotal));
      await loadOrders();
      onChanged();
    } catch (error) {
      toast.error(
        error instanceof DeskError ? error.message : "تعذر ترجيع القطع للمخزون. جرّب تاني.",
      );
    } finally {
      setStockBusyId(null);
    }
  };

  const takeReturnOut = async (order: OrderRow) => {
    setConfirming(null);
    setStockBusyId(order.id);
    try {
      const result = await takeReturnStockOutAgain(order.id);
      toast.success(returnStockUndoneMessage(result.units));
      await loadOrders();
      onChanged();
    } catch (error) {
      toast.error(
        error instanceof DeskError ? error.message : "تعذر شيل القطع من المخزون. جرّب تاني.",
      );
    } finally {
      setStockBusyId(null);
    }
  };

  // The sheet he hands the courier: whatever is on screen right now, minus the
  // orders that never travel.
  const exportForCourier = () => {
    const rows = shippableOrders(filtered);
    if (rows.length === 0) {
      toast.error("مفيش طلبات تتصدّر من اللي على الشاشة. الملغي والمرتجع مش بيتصدّروا.");
      return;
    }
    const skipped = filtered.length - rows.length;
    const filename = downloadCourierCsv(rows);
    toast.success(
      `اتصدّر ${rows.length} طلب في ${filename}` +
        (skipped > 0 ? ` — و${skipped} ملغي/مرتجع اتشالوا.` : ""),
    );
  };

  const filtered = useMemo(
    () => filterOrders(orders, { term, range, status: statusFilter }),
    [orders, term, range, statusFilter],
  );

  const counts = useMemo(() => {
    const base: Record<string, number> = { all: orders.length };
    for (const order of orders) base[order.status] = (base[order.status] ?? 0) + 1;
    return base;
  }, [orders]);

  return (
    <div>
      <div className="relative mb-3">
        <Search
          size={16}
          className="absolute top-1/2 -translate-y-1/2 right-3.5 text-muted-foreground"
        />
        <input
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder="ابحث برقم الطلب أو التليفون أو الاسم"
          className="w-full min-h-[48px] border border-border rounded-xl pr-10 pl-10 bg-card outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
        />
        {term && (
          <button
            type="button"
            onClick={() => setTerm("")}
            aria-label="مسح البحث"
            className="absolute top-1/2 -translate-y-1/2 left-3 text-muted-foreground"
          >
            <X size={16} />
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-2 mb-3">
        {ORDER_RANGES.map((option) => (
          <button
            key={option.id}
            type="button"
            onClick={() => setRange(option.id)}
            className={`h-11 sm:h-8 px-3 rounded-full text-[11px] font-bold border transition ${
              range === option.id
                ? "bg-foreground text-background border-foreground"
                : "bg-card text-foreground border-border"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap gap-2">
          {[{ id: "all", label: "الكل" }, ...ORDER_STATUSES].map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setStatusFilter(chip.id)}
              className={`h-11 sm:h-9 px-3.5 rounded-full text-xs font-bold border transition ${
                statusFilter === chip.id
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card text-foreground border-border"
              }`}
            >
              {chip.label} ({counts[chip.id] ?? 0})
            </button>
          ))}
        </div>
        <div className="flex flex-shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={exportForCourier}
            className="inline-flex items-center gap-1.5 h-11 sm:h-9 px-3 rounded-xl bg-foreground text-background text-xs font-bold"
          >
            <Download size={14} />
            تصدير للشحن
          </button>
          <button
            type="button"
            onClick={() => void loadOrders()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 h-11 sm:h-9 px-3 rounded-xl border border-border bg-card text-xs font-bold disabled:opacity-60"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            تحديث
          </button>
        </div>
      </div>

      <p className="text-[11px] text-muted-foreground mb-3">
        التصدير بياخد الطلبات اللي على الشاشة بعد الفلتر والبحث، من غير الملغي والمرتجع.
      </p>

      {loadError && (
        <div className="bg-destructive/10 border border-destructive/25 rounded-2xl p-4 text-sm font-bold text-destructive mb-4">
          {loadError}
        </div>
      )}

      {!loadError && !loading && filtered.length === 0 && (
        <div className="bg-card border border-border rounded-2xl p-8 text-center">
          <ShieldAlert size={28} className="mx-auto text-muted-foreground mb-3" />
          <p className="text-sm font-bold text-foreground">
            {orders.length > 0 ? "مفيش طلب بالبحث ده" : "مفيش طلبات هنا لسه"}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            {orders.length > 0
              ? "جرّب رقم تليفون أو رقم طلب تاني، أو وسّع المدة."
              : "أي طلب يتأكد من صفحة الدفع هيظهر هنا فوراً."}
          </p>
        </div>
      )}

      <div className="space-y-4">
        {filtered.map((order) => {
          const itemTotal = order.order_items.reduce(
            (sum, item) => sum + item.quantity * Number(item.unit_price_egp),
            0,
          );
          return (
            <div key={order.id} className="bg-card border border-border rounded-2xl p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border">
                <div className="flex items-center gap-2.5">
                  <span className="text-sm font-bold text-foreground tabular-price">
                    {order.reference}
                  </span>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                      STATUS_STYLES[order.status] ?? "bg-muted text-foreground border-border"
                    }`}
                  >
                    {statusLabel(order.status)}
                  </span>
                </div>
                <span className="text-xs text-muted-foreground tabular-price">
                  {formatWhen(order.created_at)}
                </span>
              </div>

              {returnWaitsForStock(order) && (
                <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3 space-y-2">
                  <p className="text-xs font-bold text-amber-900">
                    القطع لسه مرجعتش للمخزون. لما تكون في إيدك ومتأكد إنها سليمة، رجّعها من هنا.
                  </p>
                  {confirming?.id === order.id && confirming.action === "back" ? (
                    <>
                      <p className="text-xs font-bold text-amber-900">
                        هترجع {orderUnits(order)} قطعة ({order.order_items.length} صنف) للمخزون؟
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => void putReturnBack(order)}
                          disabled={stockBusyId === order.id}
                          className="inline-flex items-center gap-1.5 h-11 px-3 rounded-xl bg-amber-600 text-white text-xs font-bold disabled:opacity-60"
                        >
                          <PackageCheck size={14} />
                          أيوه، رجّعها
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirming(null)}
                          className="inline-flex items-center h-11 px-3 rounded-xl border border-amber-300 bg-card text-xs font-bold text-amber-900"
                        >
                          إلغاء
                        </button>
                      </div>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirming({ id: order.id, action: "back" })}
                      disabled={stockBusyId === order.id}
                      className="inline-flex items-center gap-1.5 h-11 px-3 rounded-xl bg-amber-600 text-white text-xs font-bold disabled:opacity-60"
                    >
                      <PackageCheck size={14} />
                      رجّع القطع للمخزون
                    </button>
                  )}
                </div>
              )}

              {returnStockIsBack(order) && (
                <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 space-y-2">
                  <p className="text-xs font-bold text-emerald-900">
                    القطع رجعت للمخزون
                    {order.stock_back_at ? ` — ${formatWhen(order.stock_back_at)}` : ""}.
                  </p>
                  {confirming?.id === order.id && confirming.action === "out" ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-emerald-900">
                        هتشيل {orderUnits(order)} قطعة من المخزون تاني؟
                      </span>
                      <button
                        type="button"
                        onClick={() => void takeReturnOut(order)}
                        disabled={stockBusyId === order.id}
                        className="inline-flex items-center gap-1.5 h-11 px-3 rounded-xl bg-emerald-700 text-white text-xs font-bold disabled:opacity-60"
                      >
                        <Undo2 size={13} />
                        أيوه، شيلها
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirming(null)}
                        className="inline-flex items-center h-11 px-3 rounded-xl border border-emerald-300 bg-card text-xs font-bold text-emerald-900"
                      >
                        إلغاء
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirming({ id: order.id, action: "out" })}
                      disabled={stockBusyId === order.id}
                      className="inline-flex items-center gap-1.5 h-11 px-3 rounded-xl border border-emerald-300 bg-card text-xs font-bold text-emerald-900 disabled:opacity-60"
                    >
                      <Undo2 size={13} />
                      تراجع
                    </button>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 py-3 text-sm">
                <div>
                  <span className="text-xs text-muted-foreground block">العميل</span>
                  <span className="font-bold text-foreground">{order.customer_name}</span>
                  <div className="flex flex-wrap items-center gap-2 mt-1.5">
                    <a
                      href={`tel:${order.customer_phone}`}
                      className="inline-flex items-center gap-1 text-xs font-bold text-primary tabular-price"
                      dir="ltr"
                    >
                      <Phone size={12} /> {order.customer_phone}
                    </a>
                    {customerWhatsAppLink(
                      order.customer_phone,
                      `بخصوص طلبك رقم ${order.reference} من Mobile Magic`,
                    ) && (
                      <a
                        href={
                          customerWhatsAppLink(
                            order.customer_phone,
                            `بخصوص طلبك رقم ${order.reference} من Mobile Magic`,
                          ) ?? undefined
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#1f9d55]"
                      >
                        <MessageCircle size={12} /> واتساب
                      </a>
                    )}
                    {order.alt_phone && (
                      <span className="text-xs text-muted-foreground tabular-price" dir="ltr">
                        بديل: {order.alt_phone}
                      </span>
                    )}
                  </div>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground block">العنوان</span>
                  <span className="font-bold text-foreground">
                    {order.governorate ? `${order.governorate} — ` : ""}
                    {order.address}
                  </span>
                </div>
                {order.notes && (
                  <div className="sm:col-span-2 bg-muted/60 rounded-xl p-2.5">
                    <span className="text-xs text-muted-foreground block">ملاحظات العميل</span>
                    <span className="text-sm font-semibold text-foreground">{order.notes}</span>
                  </div>
                )}
              </div>

              <div className="border-t border-border pt-3 space-y-1.5">
                {order.order_items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-foreground font-semibold">
                      {item.name_snapshot}{" "}
                      <span className="text-muted-foreground">× {item.quantity}</span>
                      <span className="text-[11px] text-muted-foreground tabular-price" dir="ltr">
                        {" "}
                        {item.sku}
                      </span>
                    </span>
                    <span className="font-bold text-foreground tabular-price flex-shrink-0">
                      {formatPrice(item.quantity * Number(item.unit_price_egp))}
                    </span>
                  </div>
                ))}
              </div>

              <div className="border-t border-border mt-3 pt-3 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-muted-foreground tabular-price">
                  مجموع المنتجات {formatPrice(itemTotal)} ·{" "}
                  {order.shipping_egp === null || order.shipping_egp === undefined ? (
                    <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-1.5 py-0.5 font-bold text-amber-700">
                      الشحن يتأكد مع المتجر
                    </span>
                  ) : (
                    <>الشحن {formatPrice(Number(order.shipping_egp))}</>
                  )}{" "}
                  ·{" "}
                  <span className="text-sm font-bold text-primary">
                    {formatPrice(Number(order.total_egp))}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setOpenOrder(order)}
                    className="inline-flex items-center gap-1.5 h-11 sm:h-9 px-3 rounded-xl border border-border bg-card text-xs font-bold"
                  >
                    <Printer size={13} />
                    تفاصيل وطباعة
                  </button>
                  {order.status !== "canceled" && order.status !== "returned" && (
                    <button
                      type="button"
                      onClick={() => setEditingOrder(order)}
                      className="inline-flex items-center gap-1.5 h-11 sm:h-9 px-3 rounded-xl border border-border bg-card text-xs font-bold"
                    >
                      <Pencil size={13} />
                      تعديل
                    </button>
                  )}
                  <BadgeCheck size={16} className="text-muted-foreground" />
                  <select
                    value={order.status}
                    onChange={(e) => void changeStatus(order, e.target.value)}
                    disabled={updatingId === order.id}
                    className="h-11 sm:h-9 rounded-xl border border-border bg-background px-2 text-xs font-bold"
                    aria-label={`حالة الطلب ${order.reference}`}
                  >
                    {ORDER_STATUSES.map((status) => (
                      <option key={status.id} value={status.id}>
                        {status.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {openOrder && (
        <OrderDetail order={openOrder} onClose={() => setOpenOrder(null)} />
      )}

      {editingOrder && (
        <OrderEditSheet
          order={editingOrder}
          onClose={() => setEditingOrder(null)}
          onSaved={() => {
            void loadOrders();
            onChanged();
          }}
        />
      )}

      {orders.length > 0 && (
        <p className="text-center text-xs text-muted-foreground mt-6 flex items-center justify-center gap-1.5">
          <CheckCircle2 size={13} /> آخر 200 طلب
        </p>
      )}
    </div>
  );
};

export default OrdersPanel;
