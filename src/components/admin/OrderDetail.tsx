import { Printer, X } from "lucide-react";
import { formatPrice, STORE_CONFIG } from "@/lib/catalog";
import type { OrderRow } from "@/lib/orders-desk";

/**
 * One order, big enough to pack from a phone and clean enough to print for the
 * courier. The print button hands the browser its own dialog, so the sheet can
 * go to a phone printer or be saved as a PDF and sent on WhatsApp.
 */

const STATUS_LABELS: Record<string, string> = {
  pending: "جديد",
  confirmed: "تم التأكيد",
  fulfilled: "تم التسليم",
  canceled: "ملغي",
};

const PAYMENT_LABELS: Record<string, string> = {
  cod: "دفع عند الاستلام",
  cash: "دفع عند الاستلام",
  card: "بطاقة",
};

function formatWhen(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("ar-EG", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Africa/Cairo",
  });
}

interface Props {
  order: OrderRow;
  onClose: () => void;
}

const OrderDetail = ({ order, onClose }: Props) => {
  const itemsTotal = order.order_items.reduce(
    (sum, item) => sum + item.quantity * Number(item.unit_price_egp),
    0,
  );

  return (
    <div className="fixed inset-0 z-50 bg-foreground/40 flex items-start justify-center overflow-y-auto p-0 sm:p-6 print:static print:block print:bg-white print:p-0">
      <div className="bg-card w-full sm:max-w-lg rounded-none sm:rounded-3xl border border-border my-0 sm:my-4 print:border-0 print:shadow-none">
        <div className="sticky top-0 bg-card border-b border-border px-4 py-3 flex items-center justify-between gap-2 print:hidden">
          <h2 className="text-sm font-bold text-foreground">طلب {order.reference}</h2>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 h-11 sm:h-10 px-3 rounded-xl bg-primary text-primary-foreground text-xs font-bold"
            >
              <Printer size={14} />
              طباعة
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="w-11 h-11 sm:w-10 sm:h-10 rounded-xl border border-border flex items-center justify-center"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div id="print-order" className="px-4 py-4 space-y-4 text-foreground">
          <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
            <div>
              <p className="text-base font-bold">{STORE_CONFIG.brandName}</p>
              <p className="text-[11px] text-muted-foreground">
                {STORE_CONFIG.whatsappDisplay} · {STORE_CONFIG.tagline}
              </p>
            </div>
            <div className="text-left">
              <p className="text-sm font-bold tabular-price" dir="ltr">
                {order.reference}
              </p>
              <p className="text-[11px] text-muted-foreground">{formatWhen(order.created_at)}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <span className="text-[11px] text-muted-foreground block">العميل</span>
              <span className="font-bold">{order.customer_name}</span>
            </div>
            <div>
              <span className="text-[11px] text-muted-foreground block">الحالة</span>
              <span className="font-bold">{STATUS_LABELS[order.status] ?? order.status}</span>
            </div>
            <div>
              <span className="text-[11px] text-muted-foreground block">التليفون</span>
              <span className="font-bold tabular-price" dir="ltr">
                {order.customer_phone}
                {order.alt_phone ? ` / ${order.alt_phone}` : ""}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-muted-foreground block">الدفع</span>
              <span className="font-bold">
                {PAYMENT_LABELS[order.payment_method] ?? order.payment_method}
              </span>
            </div>
            <div className="col-span-2">
              <span className="text-[11px] text-muted-foreground block">العنوان</span>
              <span className="font-bold">
                {order.governorate ? `${order.governorate} — ` : ""}
                {order.address}
              </span>
            </div>
            {order.notes && (
              <div className="col-span-2">
                <span className="text-[11px] text-muted-foreground block">ملاحظات</span>
                <span className="font-semibold">{order.notes}</span>
              </div>
            )}
          </div>

          <div className="border-t border-border pt-3">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[11px] text-muted-foreground">
                  <th className="text-right font-bold pb-1.5">المنتج</th>
                  <th className="text-center font-bold pb-1.5">الكمية</th>
                  <th className="text-left font-bold pb-1.5">الإجمالي</th>
                </tr>
              </thead>
              <tbody>
                {order.order_items.map((item) => (
                  <tr key={item.id} className="border-t border-border/60">
                    <td className="py-2">
                      <span className="font-semibold block leading-snug">{item.name_snapshot}</span>
                      <span className="text-[11px] text-muted-foreground tabular-price" dir="ltr">
                        {item.sku}
                      </span>
                    </td>
                    <td className="text-center tabular-price font-bold">{item.quantity}</td>
                    <td className="text-left tabular-price font-bold whitespace-nowrap">
                      {formatPrice(item.quantity * Number(item.unit_price_egp))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="border-t border-border pt-3 space-y-1 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">مجموع المنتجات</span>
              <span className="tabular-price font-bold">{formatPrice(itemsTotal)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">الشحن</span>
              {order.shipping_egp === null || order.shipping_egp === undefined ? (
                <span className="font-bold text-amber-700">يتأكد مع المتجر</span>
              ) : (
                <span className="tabular-price font-bold">
                  {formatPrice(Number(order.shipping_egp))}
                </span>
              )}
            </div>
            <div className="flex items-center justify-between text-base pt-1 border-t border-border">
              <span className="font-bold">
                {order.shipping_egp === null || order.shipping_egp === undefined
                  ? "إجمالي المنتجات (قبل الشحن)"
                  : "الإجمالي"}
              </span>
              <span className="tabular-price font-bold text-primary">
                {formatPrice(Number(order.total_egp))}
              </span>
            </div>
          </div>

          <p className="text-[10px] text-muted-foreground text-center pt-2">
            شكراً لطلبك من {STORE_CONFIG.brandName}
          </p>
        </div>
      </div>
    </div>
  );
};

export default OrderDetail;
