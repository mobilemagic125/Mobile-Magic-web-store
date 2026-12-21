import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Trash2,
  Minus,
  Plus,
  ShieldCheck,
  Lock,
  Truck,
  Banknote,
  CheckCircle2,
  MessageCircle,
  ShoppingBag,
  ArrowLeft,
  Sparkles,
} from "lucide-react";
import { useCart, type CartItem } from "@/contexts/CartContext";
import {
  EGYPT_GOVERNORATES,
  formatPrice,
  governorateName,
  isValidEgyptPhone,
  buildWhatsAppUrl,
  shippingForRate,
} from "@/lib/catalog";
import { useShippingRates } from "@/hooks/useShippingRates";
import SEO from "@/components/SEO";
import { toast } from "sonner";
import { placeOrder, createCheckoutToken } from "@/lib/orders-api";
import { fetchProductBySku } from "@/lib/catalog-api";
import type { Product } from "@/types/catalog";
import { countedNoun, PIECE_FORMS } from "@/lib/arabic";
import ProductName from "@/components/ProductName";
import ProductImage from "@/components/ProductImage";

/**
 * Turnstile on the checkout.
 *
 * The challenge is asked for only when the customer presses the order button,
 * never on page load, so browsing the shop costs them nothing. In managed mode
 * most people pass without seeing anything; only a suspicious visitor gets a
 * widget to touch. The token it produces is checked by the place-order function
 * before anything is written, and Turnstile tokens are single use.
 */
const TURNSTILE_SITE_KEY =
  (import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined) ??
  "0x4AAAAAAG6khFncBpgVzKFf";
const TURNSTILE_SCRIPT =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&hl=ar";

let turnstileScript: Promise<void> | null = null;

function loadTurnstile(): Promise<void> {
  if (typeof window !== "undefined" && window.turnstile) return Promise.resolve();
  if (turnstileScript) return turnstileScript;
  turnstileScript = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = TURNSTILE_SCRIPT;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("turnstile script failed to load"));
    document.head.appendChild(script);
  });
  return turnstileScript;
}

declare global {
  interface Window {
    turnstile?: {
      render: (element: HTMLElement, options: Record<string, unknown>) => string;
      reset: (widgetId?: string) => void;
    };
  }
}

interface SubmittedOrder {
  reference: string;
  customerName: string;
  phone: string;
  altPhone: string;
  governorateName: string;
  deliveryEstimate: string;
  address: string;
  notes: string;
  items: CartItem[];
  subtotal: number;
  /** null when the governorate has no rate yet: settled with the shop. */
  shippingCost: number | null;
  total: number;
  createdAt: string;
  /** False when the server never got the order and the customer only has WhatsApp. */
  recorded: boolean;
}

const Checkout = () => {
  const {
    items,
    removeFromCart,
    updateQuantity,
    totalPrice,
    totalSavings,
    clearCart,
    refreshSnapshots,
  } = useCart();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [altPhone, setAltPhone] = useState("");
  const [governorateId, setGovernorateId] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submittedOrder, setSubmittedOrder] = useState<SubmittedOrder | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  // The challenge is not loaded until the customer presses the order button.
  const [turnstileVisible, setTurnstileVisible] = useState(false);
  const [turnstileError, setTurnstileError] = useState("");
  const [pendingToken, setPendingToken] = useState<string | null>(null);
  const turnstileTokenRef = useRef<string | null>(null);
  const turnstileBoxRef = useRef<HTMLDivElement | null>(null);
  const turnstileWidgetRef = useRef<string | null>(null);
  // One token per checkout, reused on retry so the same order cannot be saved twice.
  const clientTokenRef = useRef<string>(createCheckoutToken());

  const { rates: shippingRates } = useShippingRates();
  const selectedGov = EGYPT_GOVERNORATES.find((g) => g.id === governorateId);
  const shipping = shippingForRate(shippingRates?.[governorateId]);
  const finalTotal = totalPrice + (shipping.cost ?? 0);

  const validate = () => {
    const nextErrors: Record<string, string> = {};
    if (fullName.trim().length < 3) {
      nextErrors.fullName = "يرجى كتابة الاسم بالكامل (3 أحرف على الأقل)";
    }
    if (!isValidEgyptPhone(phone)) {
      nextErrors.phone = "يرجى إدخال رقم موبايل مصري صحيح (مثال: 010XXXXXXXX)";
    }
    if (altPhone.trim() && !isValidEgyptPhone(altPhone)) {
      nextErrors.altPhone = "الرقم البديل غير صحيح (يجب أن يكون 11 رقماً يبدأ بـ 01)";
    }
    if (!governorateId) {
      nextErrors.governorateId = "يرجى اختيار المحافظة";
    }
    if (address.trim().length < 8) {
      nextErrors.address = "يرجى كتابة العنوان بالتفصيل (الشارع، العمارة، علامة مميزة)";
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const submitOrder = async (options?: { retry?: boolean; token?: string }) => {
    if (submitting) return;
    if (!options?.retry && !validate()) {
      toast.error("يرجى مراجعة البيانات المطلوبة");
      return;
    }

    setSubmitError("");
    setSubmitting(true);

    const customer = {
      name: fullName.trim(),
      phone: phone.trim(),
      alt_phone: altPhone.trim(),
      governorate: governorateId,
      address: address.trim(),
      notes: notes.trim(),
    };

    const outcome = await placeOrder(
      customer,
      items,
      clientTokenRef.current,
      options?.token ?? turnstileTokenRef.current,
    );
    setSubmitting(false);

    if (outcome.status === "rejected") {
      setSubmitError(outcome.message);
      toast.error(outcome.message);
      if (outcome.code === "turnstile_failed") {
        // The token was missing, reused or expired. Start a fresh challenge so
        // the customer's next press can go through instead of dead-ending.
        turnstileTokenRef.current = null;
        if (turnstileWidgetRef.current && window.turnstile) {
          window.turnstile.reset(turnstileWidgetRef.current);
        }
      }
      // The server refused because a price or the stock moved. Pull the fresh
      // rows so the cart shows what is actually available before the retry.
      void Promise.all(items.map((item) => fetchProductBySku(item.product.sku)))
        .then((fresh) => refreshSnapshots(fresh.filter((product): product is Product => Boolean(product))))
        .catch(() => undefined);
      return;
    }

    const recorded = outcome.status === "recorded";
    const serverTotals = recorded ? outcome.order : null;

    const order: SubmittedOrder = {
      // A temporary reference can never be mistaken for a saved order number.
      reference: recorded
        ? outcome.order.reference
        : `TMP-${Math.floor(100000 + Math.random() * 900000)}`,
      customerName: customer.name,
      phone: customer.phone,
      altPhone: customer.alt_phone,
      governorateName: governorateName(customer.governorate),
      deliveryEstimate: selectedGov?.deliveryEstimate ?? "2 - 5 أيام عمل",
      address: customer.address,
      notes: customer.notes,
      items: [...items],
      subtotal: serverTotals ? serverTotals.subtotal : totalPrice,
      shippingCost: serverTotals ? (serverTotals.shipping ?? null) : shipping.cost,
      total: serverTotals ? serverTotals.total : finalTotal,
      createdAt: new Date().toISOString(),
      recorded,
    };

    if (recorded) {
      clientTokenRef.current = createCheckoutToken();
      clearCart();
      toast.success(`تم تسجيل طلبك رقم ${order.reference} بنجاح!`);
    }

    setSubmittedOrder(order);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!validate()) {
      toast.error("يرجى مراجعة البيانات المطلوبة");
      return;
    }
    if (turnstileTokenRef.current) {
      void submitOrder({ token: turnstileTokenRef.current });
      return;
    }
    // First press: show the challenge now, and submit when it hands back a token.
    setTurnstileError("");
    setTurnstileVisible(true);
    if (turnstileWidgetRef.current && window.turnstile) {
      window.turnstile.reset(turnstileWidgetRef.current);
    }
  };

  // Draws the challenge the first time it is needed.
  useEffect(() => {
    if (!turnstileVisible) return;
    let cancelled = false;
    loadTurnstile()
      .then(() => {
        if (cancelled || !turnstileBoxRef.current || !window.turnstile) return;
        if (turnstileWidgetRef.current) return;
        turnstileWidgetRef.current = window.turnstile.render(turnstileBoxRef.current, {
          sitekey: TURNSTILE_SITE_KEY,
          language: "ar",
          theme: "light",
          callback: (token: string) => setPendingToken(token),
          "error-callback": () => {
            turnstileTokenRef.current = null;
            setTurnstileError(
              "التحقق من إنك مش روبوت فشل. اضغط تأكيد الطلب تاني، أو كلمنا على واتساب.",
            );
          },
          "expired-callback": () => {
            turnstileTokenRef.current = null;
          },
        });
      })
      .catch(() => {
        setTurnstileError(
          "تعذر تحميل أداة التحقق. راجع الاتصال واضغط تأكيد الطلب تاني، أو كلمنا على واتساب.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, [turnstileVisible]);

  // The token arrives asynchronously; submit from here so the order is sent with
  // the details as they stand at that moment, not the ones from the first press.
  useEffect(() => {
    if (!pendingToken) return;
    const token = pendingToken;
    setPendingToken(null);
    turnstileTokenRef.current = token;
    void submitOrder({ token });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingToken]);

  if (submittedOrder) {
    const orderLines = submittedOrder.items
      .map(
        (i) =>
          `• ${i.product.name} (الكمية: ${i.quantity}) — ${formatPrice(
            i.product.price * i.quantity,
          )}`,
      )
      .join("\n");

    const whatsappSummary = [
      submittedOrder.recorded
        ? `طلب جديد من متجر Mobile Magic 🛒`
        : `⚠️ طلب لم يُسجل في النظام — يرجى تسجيله يدوياً`,
      submittedOrder.recorded
        ? `رقم الطلب: ${submittedOrder.reference}`
        : `رقم مؤقت: ${submittedOrder.reference} (لم يُسجل على السيرفر)`,
      `الاسم: ${submittedOrder.customerName}`,
      `الموبايل: ${submittedOrder.phone}`,
      submittedOrder.altPhone ? `رقم بديل: ${submittedOrder.altPhone}` : null,
      `المحافظة: ${submittedOrder.governorateName}`,
      `العنوان: ${submittedOrder.address}`,
      submittedOrder.notes ? `ملاحظات: ${submittedOrder.notes}` : null,
      ``,
      `المنتجات:`,
      orderLines,
      ``,
      submittedOrder.shippingCost === null
        ? `الشحن: يتأكد مع المتجر`
        : `الشحن: ${formatPrice(submittedOrder.shippingCost)}`,
      `الإجمالي (الدفع عند الاستلام): ${formatPrice(submittedOrder.total)}`,
    ]
      .filter(Boolean)
      .join("\n");

    return (
      <div className="max-w-2xl mx-auto py-12 px-4 sm:px-6 pb-28 md:pb-14">
        <SEO title="تم تأكيد طلبك | Mobile Magic" description="تفاصيل تأكيد طلبك من Mobile Magic." />
        <div className="bg-card border border-border rounded-3xl p-6 sm:p-8 shadow-soft text-center">
          <div className="w-16 h-16 bg-success/15 text-success rounded-2xl flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 size={36} />
          </div>
          <span
            className={`inline-block text-xs font-bold px-3 py-1 rounded-full mb-2 tabular-price ${
              submittedOrder.recorded
                ? "bg-primary/10 text-primary"
                : "bg-destructive/10 text-destructive"
            }`}
          >
            {submittedOrder.recorded ? "رقم الطلب" : "رقم مؤقت"}: {submittedOrder.reference}
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground mb-2">
            {submittedOrder.recorded ? "تم تسجيل طلبك بنجاح!" : "طلبك جاهز، لكن لسه ما اتسجلش"}
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground max-w-md mx-auto">
            شكراً لتسوقك من Mobile Magic يا{" "}
            <strong className="text-foreground">{submittedOrder.customerName}</strong>.{" "}
            {submittedOrder.recorded
              ? "يمكنك تأكيد الطلب مباشرة عبر واتساب لتسريع التجهيز والشحن."
              : "ابعت تفاصيل الطلب على واتساب زي ما هي، وفريق المتجر هيسجله بنفسه."}
          </p>

          {!submittedOrder.recorded && (
            <div className="mt-5 text-right bg-destructive/10 border border-destructive/25 rounded-2xl p-4">
              <p className="text-sm font-bold text-destructive mb-1">
                الطلب لم يُسجل في قاعدة بيانات المتجر
              </p>
              <p className="text-xs text-foreground/80 leading-relaxed">
                الاتصال بالسيرفر فشل، فالمتجر لسه مش شايف الطلب ده في لوحة الطلبات. ابعت الرسالة على
                واتساب عشان ما يضيعش، أو جرّب تسجيله تاني من الزر اللي تحت.
              </p>
              <button
                type="button"
                onClick={() => void submitOrder({ retry: true })}
                disabled={submitting}
                className="mt-3 inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-destructive text-white font-bold text-sm disabled:opacity-60"
              >
                {submitting ? "بيحاول تاني..." : "إعادة محاولة التسجيل"}
              </button>
            </div>
          )}

          {/* Direct WhatsApp Order Confirmation CTA */}
          <div className="mt-6">
            <a
              href={buildWhatsAppUrl(whatsappSummary)}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 min-h-[50px] px-7 rounded-xl bg-[#25D366] hover:bg-[#1fb85a] text-white font-bold text-base shadow-md transition"
            >
              <MessageCircle size={20} />
              <span>أرسل تفاصيل الطلب على واتساب للتأكيد الفوري</span>
            </a>
          </div>

          {/* Order Details Summary */}
          <div className="mt-8 text-right bg-background border border-border rounded-2xl p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm border-b border-border pb-4">
              <div>
                <span className="text-xs text-muted-foreground block">المحافظة والتوصيل المتوقع</span>
                <span className="font-bold text-foreground">
                  {submittedOrder.governorateName} ({submittedOrder.deliveryEstimate})
                </span>
              </div>
              <div>
                <span className="text-xs text-muted-foreground block">رقم التواصل</span>
                <span className="font-bold text-foreground tabular-price" dir="ltr">
                  {submittedOrder.phone}
                </span>
              </div>
              <div className="sm:col-span-2">
                <span className="text-xs text-muted-foreground block">عنوان التوصيل</span>
                <span className="font-bold text-foreground">{submittedOrder.address}</span>
              </div>
            </div>

            <div className="space-y-2.5">
              {submittedOrder.items.map((item) => (
                <div key={item.product.id} className="flex items-center justify-between gap-3 text-sm">
                  <span className="flex items-baseline gap-1.5 min-w-0 text-foreground font-semibold">
                    <ProductName name={item.product.name} lines={1} />
                    <span className="text-muted-foreground flex-shrink-0">× {item.quantity}</span>
                  </span>
                  <span className="font-bold text-foreground tabular-price flex-shrink-0">
                    {formatPrice(item.product.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            {submittedOrder.shippingCost === null && (
              <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 text-xs font-bold text-amber-700 leading-relaxed">
                الشحن بيتأكد مع المتجر بعد الطلب، وبنكلمك على رقمك لتأكيده قبل الشحن. إجمالي
                المنتجات اللي فوق مش شامل الشحن.
              </div>
            )}
            <div className="border-t border-border pt-3 flex items-center justify-between font-bold text-lg text-price">
              <span>
                {submittedOrder.shippingCost === null
                  ? "إجمالي المنتجات"
                  : "الإجمالي عند الاستلام"}
              </span>
              <span className="tabular-price">{formatPrice(submittedOrder.total)}</span>
            </div>
          </div>

          <div className="mt-7 flex flex-col sm:flex-row justify-center gap-3">
            <Link
              to="/shop"
              className="inline-flex items-center justify-center gap-2 bg-primary hover:bg-primary-dark text-primary-foreground font-bold py-3 px-7 rounded-xl transition"
            >
              <span>متابعة التسوق</span>
              <ArrowLeft size={16} />
            </Link>
            <Link
              to="/"
              className="inline-flex items-center justify-center py-3 px-7 rounded-xl border border-border bg-card hover:bg-muted font-bold text-foreground transition"
            >
              العودة للرئيسية
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-md mx-auto text-center py-24 px-4">
        <SEO title="سلة المشتريات | Mobile Magic" description="راجع سلة المشتريات وأتمم طلبك بأمان." />
        <div className="w-20 h-20 rounded-2xl bg-muted mx-auto flex items-center justify-center text-muted-foreground mb-5">
          <ShoppingBag size={36} />
        </div>
        <h1 className="text-2xl font-bold text-foreground mb-2">سلة المشتريات فاضية</h1>
        <p className="text-sm text-muted-foreground mb-6">
          أضف المنتجات التي تحتاجها من المتجر ثم عد هنا لإتمام طلبك بكل سهولة.
        </p>
        <Link
          to="/shop"
          className="inline-flex items-center gap-2 bg-primary hover:bg-primary-dark text-primary-foreground font-bold py-3.5 px-8 rounded-xl shadow-float transition"
        >
          <span>تصفح المتجر</span>
          <ArrowLeft size={16} />
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-28 md:pb-14">
      <SEO
        title="إتمام الطلب | Mobile Magic"
        description="أكمل بيانات التوصيل في Mobile Magic — الدفع عند الاستلام وشحن سريع لجميع محافظات مصر."
        canonicalPath="/checkout"
      />

      <div className="mb-7">
        <div className="inline-flex items-center gap-1.5 text-xs font-bold text-success bg-success/10 px-3 py-1 rounded-full mb-2">
          <Lock size={13} />
          <span>طلب آمن بدون بطاقة بنكية — الدفع عند الاستلام</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-foreground">إتمام الطلب</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* Order Summary (Shown cleanly first on mobile? No, sticky right on desktop & accessible) */}
        <div className="lg:col-span-5 lg:order-2">
          <div className="bg-card p-5 sm:p-6 rounded-2xl border border-border shadow-soft lg:sticky lg:top-32">
            <h2 className="text-lg font-bold border-b border-border pb-3.5 mb-4 flex items-center justify-between">
              <span>ملخص الطلب</span>
              <span className="text-xs font-bold text-muted-foreground tabular-price">
                {countedNoun(items.reduce((s, i) => s + i.quantity, 0), PIECE_FORMS)}
              </span>
            </h2>

            {/* Items */}
            <div className="space-y-4 max-h-80 overflow-y-auto pl-1 mb-5">
              {items.map((item) => (
                <div key={item.product.id} className="flex items-center gap-3">
                  <Link
                    to={`/product/${item.product.id}`}
                    className="w-16 h-16 rounded-xl bg-white border border-border p-1.5 flex-shrink-0 flex items-center justify-center"
                  >
                    <ProductImage
                      src={item.product.image}
                      className="w-full h-full object-contain"
                      alt={item.product.name}
                      sizes="64px"
                    />
                  </Link>
                  <div className="flex-1 min-w-0">
                    <Link
                      to={`/product/${item.product.id}`}
                      className="font-bold text-sm text-foreground hover:text-primary leading-snug"
                    >
                      <ProductName name={item.product.name} lines={2} />
                    </Link>
                    <div className="flex items-center gap-2 mt-1.5">
                      <div className="inline-flex items-center border border-border rounded-lg bg-background">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.product.id, item.quantity - 1)}
                          aria-label="تقليل الكمية"
                          className="w-7 h-7 flex items-center justify-center hover:bg-muted rounded-r-lg"
                        >
                          <Minus size={12} />
                        </button>
                        <span className="w-7 text-center text-xs font-bold tabular-price">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.product.id, item.quantity + 1)}
                          disabled={item.quantity >= item.product.stock}
                          aria-label="زيادة الكمية"
                          className="w-7 h-7 flex items-center justify-center hover:bg-muted rounded-l-lg disabled:opacity-40"
                        >
                          <Plus size={12} />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.product.id)}
                        aria-label={`إزالة ${item.product.name}`}
                        className="p-1.5 text-muted-foreground hover:text-destructive transition mr-auto"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                  <div className="font-bold text-sm text-foreground tabular-price flex-shrink-0">
                    {formatPrice(item.product.price * item.quantity)}
                  </div>
                </div>
              ))}
            </div>

            {totalSavings > 0 && (
              <div className="flex items-center justify-between text-xs font-bold text-success bg-success/10 px-3 py-2 rounded-lg mb-4">
                <span className="flex items-center gap-1.5">
                  <Sparkles size={14} /> إجمالي التوفير
                </span>
                <span className="tabular-price">{formatPrice(totalSavings)}</span>
              </div>
            )}

            <div className="border-t border-border pt-4 space-y-2.5 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>المجموع الفرعي</span>
                <span className="font-bold text-foreground tabular-price">
                  {formatPrice(totalPrice)}
                </span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>تكلفة الشحن</span>
                <span
                  className={`font-bold tabular-price ${
                    shipping.status === "priced" ? "text-foreground" : "text-amber-600"
                  }`}
                >
                  {shipping.status === "priced"
                    ? formatPrice(shipping.cost)
                    : governorateId
                      ? "هيتأكد مع المتجر"
                      : "بيتحدد حسب المحافظة"}
                </span>
              </div>
              {governorateId && shipping.status === "unpriced" && (
                <p className="text-xs font-semibold text-amber-600 leading-relaxed">
                  شحن {governorateName(governorateId)} بيتأكد مع المتجر بعد الطلب، وبنكلمك على
                  رقمك لتأكيده قبل الشحن.
                </p>
              )}
              {selectedGov && (
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>التوصيل المتوقع ({selectedGov.name})</span>
                  <span className="font-bold text-foreground">{selectedGov.deliveryEstimate}</span>
                </div>
              )}
            </div>

            <div className="border-t border-border mt-4 pt-4 flex justify-between items-baseline">
              <span className="font-bold text-base text-foreground">الإجمالي</span>
              <span className="font-bold text-2xl text-price tabular-price">
                {formatPrice(finalTotal)}
              </span>
            </div>
          </div>
        </div>

        {/* Shipping Form */}
        <div className="lg:col-span-7 lg:order-1 bg-card p-5 sm:p-7 rounded-2xl border border-border shadow-soft">
          <h2 className="text-lg font-bold border-b border-border pb-3.5 mb-5">
            بيانات التوصيل
          </h2>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label htmlFor="checkout-gov" className="block text-sm font-bold mb-1.5">
                المحافظة <span className="text-destructive">*</span>
              </label>
              <select
                id="checkout-gov"
                value={governorateId}
                onChange={(e) => {
                  setGovernorateId(e.target.value);
                  if (errors.governorateId) setErrors((p) => ({ ...p, governorateId: "" }));
                }}
                className={`w-full h-12 border rounded-xl px-4 bg-background outline-none transition cursor-pointer ${
                  errors.governorateId
                    ? "border-destructive focus:ring-2 focus:ring-destructive/20"
                    : "border-border focus:border-primary focus:ring-2 focus:ring-primary/15"
                }`}
              >
                <option value="">اختر المحافظة...</option>
                {EGYPT_GOVERNORATES.map((gov) => (
                  <option key={gov.id} value={gov.id}>
                    {gov.name} ({gov.deliveryEstimate})
                  </option>
                ))}
              </select>
              {errors.governorateId && (
                <p className="text-xs font-semibold text-destructive mt-1">
                  {errors.governorateId}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="checkout-name" className="block text-sm font-bold mb-1.5">
                الاسم بالكامل <span className="text-destructive">*</span>
              </label>
              <input
                id="checkout-name"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (errors.fullName) setErrors((p) => ({ ...p, fullName: "" }));
                }}
                className={`w-full h-12 border rounded-xl px-4 bg-background outline-none transition ${
                  errors.fullName
                    ? "border-destructive focus:ring-2 focus:ring-destructive/20"
                    : "border-border focus:border-primary focus:ring-2 focus:ring-primary/15"
                }`}
                placeholder="مثال: أحمد محمد علي"
              />
              {errors.fullName && (
                <p className="text-xs font-semibold text-destructive mt-1">{errors.fullName}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="checkout-phone" className="block text-sm font-bold mb-1.5">
                  رقم الموبايل (واتساب/اتصال) <span className="text-destructive">*</span>
                </label>
                <input
                  id="checkout-phone"
                  type="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    if (errors.phone) setErrors((p) => ({ ...p, phone: "" }));
                  }}
                  className={`w-full h-12 border rounded-xl px-4 bg-background outline-none transition text-left tabular-price ${
                    errors.phone
                      ? "border-destructive focus:ring-2 focus:ring-destructive/20"
                      : "border-border focus:border-primary focus:ring-2 focus:ring-primary/15"
                  }`}
                  placeholder="010 1234 5678"
                  dir="ltr"
                />
                {errors.phone && (
                  <p className="text-xs font-semibold text-destructive mt-1">{errors.phone}</p>
                )}
              </div>

              <div>
                <label htmlFor="checkout-alt-phone" className="block text-sm font-bold mb-1.5">
                  رقم بديل (اختياري)
                </label>
                <input
                  id="checkout-alt-phone"
                  type="tel"
                  value={altPhone}
                  onChange={(e) => {
                    setAltPhone(e.target.value);
                    if (errors.altPhone) setErrors((p) => ({ ...p, altPhone: "" }));
                  }}
                  className={`w-full h-12 border rounded-xl px-4 bg-background outline-none transition text-left tabular-price ${
                    errors.altPhone
                      ? "border-destructive focus:ring-2 focus:ring-destructive/20"
                      : "border-border focus:border-primary focus:ring-2 focus:ring-primary/15"
                  }`}
                  placeholder="01X XXXX XXXX"
                  dir="ltr"
                />
                {errors.altPhone && (
                  <p className="text-xs font-semibold text-destructive mt-1">{errors.altPhone}</p>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="checkout-address" className="block text-sm font-bold mb-1.5">
                العنوان بالتفصيل <span className="text-destructive">*</span>
              </label>
              <textarea
                id="checkout-address"
                rows={2}
                value={address}
                onChange={(e) => {
                  setAddress(e.target.value);
                  if (errors.address) setErrors((p) => ({ ...p, address: "" }));
                }}
                className={`w-full border rounded-xl p-3.5 bg-background outline-none transition ${
                  errors.address
                    ? "border-destructive focus:ring-2 focus:ring-destructive/20"
                    : "border-border focus:border-primary focus:ring-2 focus:ring-primary/15"
                }`}
                placeholder="المنطقة، اسم الشارع، رقم العمارة، الدور والشقة، وأقرب علامة مميزة"
              />
              {errors.address && (
                <p className="text-xs font-semibold text-destructive mt-1">{errors.address}</p>
              )}
            </div>

            <div>
              <label htmlFor="checkout-notes" className="block text-sm font-bold mb-1.5">
                ملاحظات إضافية (اختياري)
              </label>
              <input
                id="checkout-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full h-11 border border-border rounded-xl px-4 bg-background outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition"
                placeholder="مثال: يفضل الاتصال بعد الساعة 5 مساءً"
              />
            </div>

            {/* Payment Method */}
            <div className="pt-4">
              <h2 className="text-lg font-bold border-b border-border pb-3 mb-4">طريقة الدفع</h2>
              <label className="flex items-center gap-3.5 p-4 border-2 border-primary bg-primary/5 rounded-2xl cursor-pointer">
                <input
                  type="radio"
                  name="payment"
                  defaultChecked
                  className="accent-primary w-5 h-5"
                />
                <div className="flex-1">
                  <span className="font-bold text-foreground block">
                    الدفع عند الاستلام (كاش)
                  </span>
                  <span className="text-xs text-muted-foreground">
                    ادفع لمندوب الشحن نقداً عند استلام طلبك بكل أمان
                  </span>
                </div>
                <Banknote size={24} className="text-primary flex-shrink-0" />
              </label>
            </div>

            <div className="bg-muted/70 p-3.5 rounded-xl flex gap-2.5 text-xs text-muted-foreground leading-relaxed">
              <ShieldCheck size={18} className="text-success mt-0.5 flex-shrink-0" />
              <p>
                بعد تسجيل الطلب ستظهر لك صفحة التأكيد مع إمكانية إرسال تفاصيل الطلب مباشرة إلى واتساب خدمة العملاء لتسريع الشحن.
              </p>
            </div>

            {submitError && (
              <div className="bg-destructive/10 border border-destructive/25 rounded-xl p-3.5 text-sm font-bold text-destructive">
                {submitError}
              </div>
            )}

            {turnstileVisible && (
              <div className="rounded-xl border border-border bg-muted/40 p-3">
                <div ref={turnstileBoxRef} className="flex justify-center min-h-[65px]" />
                <p className="mt-1 text-xs text-muted-foreground text-center">
                  تحقق سريع إنك مش روبوت قبل تسجيل الطلب.
                </p>
                {turnstileError && (
                  <p className="mt-2 text-xs font-bold text-destructive text-center">
                    {turnstileError}
                  </p>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !governorateId}
              className="w-full min-h-[54px] bg-success hover:bg-success/90 text-success-foreground font-bold rounded-xl shadow-lg transition text-base sm:text-lg flex justify-center items-center gap-2 mt-2 disabled:opacity-70"
            >
              <CheckCircle2 size={20} />
              <span>
                {submitting
                  ? "بيتم تسجيل الطلب..."
                  : !governorateId
                    ? "اختر المحافظة الأول"
                    : shipping.status === "priced"
                      ? `تأكيد الطلب الآن (${formatPrice(finalTotal)})`
                      : `تأكيد الطلب الآن (${formatPrice(finalTotal)} + الشحن)`}
              </span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Checkout;
