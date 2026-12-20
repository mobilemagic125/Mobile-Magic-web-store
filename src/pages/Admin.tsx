import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  BarChart3,
  BellOff,
  BellRing,
  ClipboardList,
  FolderTree,
  LogOut,
  Package,
  RefreshCw,
  ShoppingBag,
  Star,
  Store,
  Truck,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { formatPrice } from "@/lib/catalog";
import { newOrderMessage, playNewOrderChime, setSoundEnabled, soundEnabled } from "@/lib/order-alerts";
import { useNewOrderAlerts } from "@/hooks/useNewOrderAlerts";
import SEO from "@/components/SEO";
import CategoriesPanel from "@/components/admin/CategoriesPanel";
import OrdersPanel from "@/components/admin/OrdersPanel";
import ProductsPanel from "@/components/admin/ProductsPanel";
import SalesPanel from "@/components/admin/SalesPanel";
import ShippingPanel from "@/components/admin/ShippingPanel";
import ReviewsPanel from "@/components/admin/ReviewsPanel";
import { DeskError, fetchDeskSummary, type DeskSummary } from "@/lib/desk-api";

/**
 * Desk for the shop owner: orders on one tab, products on the other, and the
 * day's numbers on top.
 *
 * The page reads through the anon key, so the database decides what it can see.
 * Orders, the summary and product editing all answer only to a signed-in user
 * whose email is the shop owner's.
 */

type Tab = "orders" | "products" | "reviews" | "categories" | "sales" | "shipping";

const TABS: { id: Tab; label: string; icon: typeof ClipboardList }[] = [
  { id: "orders", label: "الطلبات", icon: ClipboardList },
  { id: "products", label: "المنتجات", icon: Package },
  { id: "reviews", label: "التقييمات", icon: Star },
  { id: "categories", label: "الأقسام", icon: FolderTree },
  { id: "sales", label: "الأرقام", icon: BarChart3 },
  { id: "shipping", label: "الشحن", icon: Truck },
];

function SummaryStrip({
  summary,
  error,
}: {
  summary: DeskSummary | null;
  error: string;
}) {
  return (
    <div className="mb-5">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-card border border-border rounded-2xl p-3.5">
          <span className="text-xs text-muted-foreground block">طلبات النهارده</span>
          <span className="text-xl font-bold text-foreground tabular-price">
            {summary?.todayOrders ?? "—"}
          </span>
        </div>
        <div className="bg-card border border-border rounded-2xl p-3.5">
          <span className="text-xs text-muted-foreground block">قيمة النهارده</span>
          <span className="text-xl font-bold text-primary tabular-price">
            {summary ? formatPrice(summary.todayValue) : "—"}
          </span>
        </div>
        <div className="bg-card border border-border rounded-2xl p-3.5">
          <span className="text-xs text-muted-foreground block">مستنية تأكيد</span>
          <span className="text-xl font-bold text-amber-600 tabular-price">
            {summary?.pendingOrders ?? "—"}
          </span>
          {(summary?.unpricedShipping ?? 0) > 0 && (
            <span className="block text-[11px] font-bold text-amber-700 mt-0.5">
              منهم {summary?.unpricedShipping} شحنهم بيتأكد
            </span>
          )}
        </div>
        <div className="bg-card border border-border rounded-2xl p-3.5">
          <span className="text-xs text-muted-foreground block">منتجات خلصت</span>
          <span className="text-xl font-bold text-rose-600 tabular-price">
            {summary?.zeroStock ?? "—"}
          </span>
        </div>
      </div>
      {error && <p className="text-xs font-bold text-destructive mt-2">{error}</p>}
    </div>
  );
}

const Admin = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [signingIn, setSigningIn] = useState(false);
  const [signInError, setSignInError] = useState("");
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);

  const [tab, setTab] = useState<Tab>("orders");
  const [summary, setSummary] = useState<DeskSummary | null>(null);
  const [summaryError, setSummaryError] = useState("");
  /** Orders that arrived while he was looking at another tab. */
  const [newOrders, setNewOrders] = useState(0);
  const [ordersRefresh, setOrdersRefresh] = useState(0);
  const [sound, setSound] = useState(() => soundEnabled());
  const soundRef = useRef(sound);
  soundRef.current = sound;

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

  // Numbers that were right a moment ago stay on screen when a refresh fails:
  // `summary` is only replaced by a fresh answer, never cleared by an error.
  const loadSummary = useCallback(async (): Promise<boolean> => {
    try {
      setSummary(await fetchDeskSummary());
      setSummaryError("");
      return true;
    } catch (error) {
      setSummaryError(
        error instanceof DeskError ? error.message : "تعذر تحميل أرقام النهارده.",
      );
      return false;
    }
  }, []);

  // The four counters are one request. A failed or stalled one used to leave them
  // at «—» until the owner pressed تحديث or reloaded the page, so this retries
  // with a widening gap and asks again whenever the tab comes back.
  useEffect(() => {
    if (!sessionEmail) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const gaps = [0, 3000, 6000, 12000, 30000];
    const attempt = async (index: number) => {
      const ok = await loadSummary();
      if (cancelled || ok) return;
      const next = index + 1;
      if (next >= gaps.length) return;
      timer = setTimeout(() => void attempt(next), gaps[next]);
    };
    void attempt(0);
    const onWake = () => {
      if (document.visibilityState === "visible") void loadSummary();
    };
    document.addEventListener("visibilitychange", onWake);
    window.addEventListener("focus", onWake);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onWake);
      window.removeEventListener("focus", onWake);
    };
  }, [sessionEmail, loadSummary]);

  // An order that arrives while the desk is open says so: a toast, a chime if he
  // wants one, and a count on الطلبات until he looks.
  useNewOrderAlerts({
    enabled: Boolean(sessionEmail),
    onNewOrder: (order) => {
      setNewOrders((count) => count + 1);
      setOrdersRefresh((count) => count + 1);
      toast.success(newOrderMessage(order), { duration: 12_000 });
      if (soundRef.current) playNewOrderChime();
      void loadSummary();
    },
  });

  const toggleSound = () => {
    const next = !sound;
    setSound(next);
    setSoundEnabled(next);
    if (next) playNewOrderChime();
  };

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
    setSummary(null);
  };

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
        <SEO title="لوحة المتجر | Mobile Magic" description="لوحة إدارة متجر Mobile Magic." />
        <form
          onSubmit={handleSignIn}
          className="w-full max-w-sm bg-card border border-border rounded-3xl p-6 shadow-soft"
        >
          <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-4">
            <ClipboardList size={26} />
          </div>
          <h1 className="text-xl font-bold text-foreground mb-1">لوحة المتجر</h1>
          <p className="text-xs text-muted-foreground mb-5">
            دخول مالك المتجر فقط. الطلبات والتعديلات مش متاحة لأي حد تاني.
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

          {signInError && <p className="text-xs font-bold text-destructive mt-3">{signInError}</p>}

          <button
            type="submit"
            disabled={signingIn}
            className="w-full min-h-[50px] mt-5 bg-primary text-primary-foreground font-bold rounded-xl disabled:opacity-70"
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
      <SEO title="لوحة المتجر | Mobile Magic" description="لوحة إدارة متجر Mobile Magic." />

      <div className="max-w-4xl mx-auto px-4 py-6 pb-20">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold text-foreground">لوحة المتجر</h1>
            <p className="text-xs text-muted-foreground mt-1" dir="ltr">
              {sessionEmail}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 h-11 sm:h-10 px-3 rounded-xl border border-border bg-card text-sm font-bold"
            >
              <Store size={15} />
              المتجر
            </Link>
            <button
              type="button"
              onClick={toggleSound}
              aria-pressed={sound}
              title={sound ? "صوت التنبيه شغال" : "صوت التنبيه مقفول"}
              className="inline-flex items-center gap-1.5 h-11 sm:h-10 px-3 rounded-xl border border-border bg-card text-sm font-bold"
            >
              {sound ? <BellRing size={15} /> : <BellOff size={15} />}
              {sound ? "الصوت شغال" : "الصوت مقفول"}
            </button>
            <button
              type="button"
              onClick={() => {
                void loadSummary();
              }}
              className="inline-flex items-center gap-1.5 h-11 sm:h-10 px-3 rounded-xl border border-border bg-card text-sm font-bold"
            >
              <RefreshCw size={15} />
              تحديث
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex items-center gap-1.5 h-11 sm:h-10 px-3 rounded-xl border border-border bg-card text-sm font-bold"
            >
              <LogOut size={15} />
              خروج
            </button>
          </div>
        </div>

        <SummaryStrip summary={summary} error={summaryError} />

        <div className="flex flex-wrap items-center sm:items-stretch gap-2 mb-4">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                if (id === "orders") setNewOrders(0);
              }}
              className={`inline-flex items-center gap-1.5 h-11 px-4 rounded-xl text-sm font-bold border transition ${
                tab === id
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card text-foreground border-border"
              }`}
            >
              <Icon size={15} />
              {label}
              {id === "orders" && newOrders > 0 && (
                <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-destructive text-white text-[11px] font-bold flex items-center justify-center">
                  {newOrders}
                </span>
              )}
            </button>
          ))}
          <span className="hidden sm:block flex-1" />
          <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <ShoppingBag size={13} /> {summary ? `${summary.totalOrders} طلب` : ""}
          </span>
        </div>

        {tab === "orders" && (
          <OrdersPanel
            refreshSignal={ordersRefresh}
            onChanged={() => void loadSummary()}
          />
        )}
        {tab === "products" && (
          <ProductsPanel summary={summary} onChanged={() => void loadSummary()} />
        )}
        {tab === "reviews" && <ReviewsPanel />}
        {tab === "categories" && <CategoriesPanel onChanged={() => void loadSummary()} />}
        {tab === "sales" && <SalesPanel />}
        {tab === "shipping" && <ShippingPanel />}
      </div>
    </div>
  );
};

export default Admin;
