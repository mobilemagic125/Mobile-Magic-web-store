import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  BadgeCheck,
  CheckCircle2,
  ClipboardList,
  LogOut,
  MessageCircle,
  Phone,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatPrice } from "@/lib/catalog";
import SEO from "@/components/SEO";
import { toast } from "sonner";

/**
 * Order desk for the shop owner.
 *
 * The page reads through the anon key, so the database decides what it can see:
 * `orders` and `order_items` only allow a signed-in user whose email is the shop
 * owner's. Nobody else, signed in or not, gets a single row.
 */

const STATUS_LABELS: Record<string, string> = {
  pending: "جديد",
  confirmed: "تم التأكيد",
  fulfilled: "تم التسليم",
  canceled: "ملغي",
};

const STATUS_STYLES: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800 border-amber-200",
  confirmed: "bg-blue-100 text-blue-800 border-blue-200",
  fulfilled: "bg-emerald-100 text-emerald-800 border-emerald-200",
  canceled: "bg-rose-100 text-rose-800 border-rose-200",
};

interface OrderItemRow {
  id: number;
  sku: string;
  name_snapshot: string;
  quantity: number;
  unit_price_egp: number;
}

interface OrderRow {
  id: string;
  reference: string;
  status: string;
  payment_method: string;
  customer_name: string;
  customer_phone: string;
  alt_phone: string | null;
  governorate: string | null;
  address: string;
  notes: string | null;
  subtotal_egp: number;
  shipping_egp: number;
  total_egp: number;
  created_at: string;
  order_items: OrderItemRow[];
}

function formatWhen(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("ar-EG", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Cairo",
  });
}

function whatsappLink(phone: string, reference: string): string {
  const digits = phone.replace(/[^\d]/g, "");
  const international = digits.startsWith("20")
    ? digits
    : `20${digits.replace(/^0+/, "")}`;
  return `https://wa.me/${international}?text=${encodeURIComponent(
    `بخصوص طلبك رقم ${reference} من Mobile Magic`,
  )}`;
}

const Admin = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [signingIn, setSigningIn] = useState(false);
  const [signInError, setSignInError] = useState("");
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);

  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSessionEmail(data.session?.user?.email ?? null);
      setCheckingSession(false);
    });
    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      setSessionEmail(session?.user?.email ?? null);
    });
    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    const { data, error } = await supabase
      .from("orders")
      .select(
        "id,reference,status,payment_method,customer_name,customer_phone,alt_phone,governorate,address,notes,subtotal_egp,shipping_egp,total_egp,created_at,order_items(id,sku,name_snapshot,quantity,unit_price_egp)",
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
    if (sessionEmail) void loadOrders();
  }, [sessionEmail, loadOrders]);

  const handleSignIn = async (event: React.FormEvent) => {
    event.preventDefault();
    setSigningIn(true);
    setSignInError("");
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setSigningIn(false);
    if (error) {
      setSignInError(
        error.message === "Invalid login credentials"
          ? "الإيميل أو كلمة السر غلط."
          : `تعذر تسجيل الدخول: ${error.message}`,
      );
      return;
    }
    setPassword("");
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setOrders([]);
  };

  const changeStatus = async (order: OrderRow, status: string) => {
    setUpdatingId(order.id);
    const { error } = await supabase.from("orders").update({ status }).eq("id", order.id);
    setUpdatingId(null);
    if (error) {
      toast.error(`تعذر تحديث حالة الطلب: ${error.message}`);
      return;
    }
    setOrders((current) =>
      current.map((row) => (row.id === order.id ? { ...row, status } : row)),
    );
    toast.success(`الطلب ${order.reference} بقى: ${STATUS_LABELS[status] ?? status}`);
  };

  const filtered = useMemo(
    () => (statusFilter === "all" ? orders : orders.filter((o) => o.status === statusFilter)),
    [orders, statusFilter],
  );

  const counts = useMemo(() => {
    const base: Record<string, number> = { all: orders.length };
    for (const order of orders) base[order.status] = (base[order.status] ?? 0) + 1;
    return base;
  }, [orders]);

  const revenue = useMemo(
    () =>
      orders
        .filter((order) => order.status !== "canceled")
        .reduce((sum, order) => sum + Number(order.total_egp ?? 0), 0),
    [orders],
  );

  if (checkingSession) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <span className="text-sm font-bold text-muted-foreground">جاري التحميل...</span>
      </div>
    );
  }

  if (!sessionEmail) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 py-10">
        <SEO title="لوحة الطلبات | Mobile Magic" description="لوحة إدارة طلبات متجر Mobile Magic." />
        <form
          onSubmit={handleSignIn}
          className="w-full max-w-sm bg-card border border-border rounded-3xl p-6 shadow-soft"
        >
          <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-4">
            <ClipboardList size={26} />
          </div>
          <h1 className="text-xl font-black text-foreground mb-1">لوحة الطلبات</h1>
          <p className="text-xs text-muted-foreground mb-5">
            دخول مالك المتجر فقط. الطلبات مش ظاهرة لأي حد تاني.
          </p>

          <label htmlFor="admin-email" className="block text-sm font-bold mb-1.5">
            الإيميل
          </label>
          <input
            id="admin-email"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            dir="ltr"
            className="w-full h-12 border border-border rounded-xl px-4 bg-background outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 mb-4 text-left"
            placeholder="you@example.com"
            required
          />

          <label htmlFor="admin-password" className="block text-sm font-bold mb-1.5">
            كلمة السر
          </label>
          <input
            id="admin-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            dir="ltr"
            className="w-full h-12 border border-border rounded-xl px-4 bg-background outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 text-left"
            placeholder="••••••••"
            required
          />

          {signInError && (
            <p className="text-xs font-bold text-destructive mt-3">{signInError}</p>
          )}

          <button
            type="submit"
            disabled={signingIn}
            className="w-full min-h-[50px] mt-5 bg-primary text-primary-foreground font-extrabold rounded-xl disabled:opacity-70"
          >
            {signingIn ? "بيتم الدخول..." : "دخول"}
          </button>

          <Link
            to="/"
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-muted-foreground hover:text-primary"
          >
            العودة للمتجر <ArrowLeft size={14} />
          </Link>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <SEO title="لوحة الطلبات | Mobile Magic" description="لوحة إدارة طلبات متجر Mobile Magic." />

      <div className="max-w-4xl mx-auto px-4 py-6 pb-20">
        <div className="flex items-start justify-between gap-3 mb-5">
          <div>
            <h1 className="text-2xl font-black text-foreground">الطلبات</h1>
            <p className="text-xs text-muted-foreground mt-1" dir="ltr">
              {sessionEmail}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadOrders()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 h-10 px-3 rounded-xl border border-border bg-card text-sm font-bold disabled:opacity-60"
            >
              <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
              تحديث
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex items-center gap-1.5 h-10 px-3 rounded-xl border border-border bg-card text-sm font-bold"
            >
              <LogOut size={15} />
              خروج
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
          <div className="bg-card border border-border rounded-2xl p-3.5">
            <span className="text-xs text-muted-foreground block">إجمالي الطلبات</span>
            <span className="text-xl font-black text-foreground tabular-price">{counts.all}</span>
          </div>
          <div className="bg-card border border-border rounded-2xl p-3.5">
            <span className="text-xs text-muted-foreground block">طلبات جديدة</span>
            <span className="text-xl font-black text-amber-600 tabular-price">
              {counts.pending ?? 0}
            </span>
          </div>
          <div className="bg-card border border-border rounded-2xl p-3.5">
            <span className="text-xs text-muted-foreground block">اتأكدت / اتسلمت</span>
            <span className="text-xl font-black text-emerald-600 tabular-price">
              {(counts.confirmed ?? 0) + (counts.fulfilled ?? 0)}
            </span>
          </div>
          <div className="bg-card border border-border rounded-2xl p-3.5">
            <span className="text-xs text-muted-foreground block">قيمة الطلبات</span>
            <span className="text-xl font-black text-primary tabular-price">
              {formatPrice(revenue)}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 mb-5">
          {[
            { value: "all", label: "الكل" },
            { value: "pending", label: "جديد" },
            { value: "confirmed", label: "تم التأكيد" },
            { value: "fulfilled", label: "تم التسليم" },
            { value: "canceled", label: "ملغي" },
          ].map((chip) => (
            <button
              key={chip.value}
              type="button"
              onClick={() => setStatusFilter(chip.value)}
              className={`h-9 px-3.5 rounded-full text-xs font-extrabold border transition ${
                statusFilter === chip.value
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card text-foreground border-border"
              }`}
            >
              {chip.label} ({counts[chip.value] ?? 0})
            </button>
          ))}
        </div>

        {loadError && (
          <div className="bg-destructive/10 border border-destructive/25 rounded-2xl p-4 text-sm font-bold text-destructive mb-4">
            {loadError}
          </div>
        )}

        {!loadError && !loading && filtered.length === 0 && (
          <div className="bg-card border border-border rounded-2xl p-8 text-center">
            <ShieldAlert size={28} className="mx-auto text-muted-foreground mb-3" />
            <p className="text-sm font-bold text-foreground">مفيش طلبات هنا لسه</p>
            <p className="text-xs text-muted-foreground mt-1">
              أي طلب يتأكد من صفحة الدفع هيظهر هنا فوراً.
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
                    <span className="text-sm font-black text-foreground tabular-price">
                      {order.reference}
                    </span>
                    <span
                      className={`text-[11px] font-extrabold px-2 py-0.5 rounded-full border ${
                        STATUS_STYLES[order.status] ?? "bg-muted text-foreground border-border"
                      }`}
                    >
                      {STATUS_LABELS[order.status] ?? order.status}
                    </span>
                  </div>
                  <span className="text-xs text-muted-foreground tabular-price">
                    {formatWhen(order.created_at)}
                  </span>
                </div>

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
                      <a
                        href={whatsappLink(order.customer_phone, order.reference)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#1f9d55]"
                      >
                        <MessageCircle size={12} /> واتساب
                      </a>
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
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 text-sm"
                    >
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
                    مجموع المنتجات {formatPrice(itemTotal)} · الشحن{" "}
                    {Number(order.shipping_egp) === 0 ? "مجاني" : formatPrice(Number(order.shipping_egp))}{" "}
                    · <span className="text-sm font-black text-primary">
                      {formatPrice(Number(order.total_egp))}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <BadgeCheck size={16} className="text-muted-foreground" />
                    <select
                      value={order.status}
                      onChange={(e) => void changeStatus(order, e.target.value)}
                      disabled={updatingId === order.id}
                      className="h-9 rounded-xl border border-border bg-background px-2 text-xs font-bold"
                      aria-label={`حالة الطلب ${order.reference}`}
                    >
                      {Object.entries(STATUS_LABELS).map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {orders.length > 0 && (
          <p className="text-center text-xs text-muted-foreground mt-6 flex items-center justify-center gap-1.5">
            <CheckCircle2 size={13} /> آخر 200 طلب
          </p>
        )}
      </div>
    </div>
  );
};

export default Admin;
