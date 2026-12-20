import { useState, useRef, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { X, Send, Bot, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { fetchProducts } from "@/lib/catalog-api";
import {
  buildWhatsAppUrl,
  formatPrice,
  normalizeSearchText,
  STORE_CONFIG,
} from "@/lib/catalog";
import { isReturnsQuestion, returnsAnswer } from "@/lib/returns-answer";

type Message = { role: "user" | "assistant"; content: string };

async function buildLocalCatalogFallback(query: string): Promise<string> {
  const normalized = normalizeSearchText(query);

  if (
    normalized.includes("شحن") ||
    normalized.includes("توصيل") ||
    normalized.includes("دفع") ||
    normalized.includes("ضمان")
  ) {
    return `تفاصيل الشحن والدفع في Mobile Magic:\n• الشحن حسب المحافظة بسعر شركة الشحن، وبيظهر في صفحة إتمام الطلب قبل تأكيد الطلب.\n• القاهرة والجيزة خلال 24-48 ساعة، وباقي المحافظات خلال 2-5 أيام عمل.\n• الدفع عند الاستلام (كاش) متاح، وعندك استبدال أو استرجاع خلال 14 يوم من الاستلام من غير سبب، و30 يوم لو المنتج فيه عيب أو غير مطابق.`;
  }

  try {
    const result = await fetchProducts({ search: query, page: 0, pageSize: 3 });
    if (result.items.length > 0) {
      const lines = result.items.map(
        (p) =>
          `• ${p.name} — ${p.price > 0 ? formatPrice(p.price) : "السعر قيد التحديث"}${
            p.discount > 0 ? ` (خصم ${p.discount}%)` : ""
          }`,
      );
      return `إليك أقرب المنتجات المتاحة في الكتالوج:\n${lines.join("\n")}\n\nيمكنك البحث عنها مباشرة في المتجر أو مراسلتنا على واتساب (${STORE_CONFIG.whatsappDisplay}).`;
    }
  } catch {
    return `مش قادر أوصل لكتالوج المتجر دلوقتي. جرّب تفتح صفحة المتجر، أو كلّمنا على واتساب ${STORE_CONFIG.whatsappDisplay}.`;
  }

  return `يمكنني مساعدتك في العثور على جرابات، باور بانك، شواحن سريعة، سماعات، كابلات، أو اسكرينات.\nاكتب اسم المنتج أو نوع موبايلك، أو تواصل معنا مباشرة عبر واتساب على ${STORE_CONFIG.whatsappDisplay}.`;
}

const QUICK_PROMPTS = [
  "عايز باور بانك شحن سريع",
  "إيه أفضل شاحن سريع عندكم؟",
  "عندكم جرابات لآيفون؟",
  "تفاصيل الشحن والدفع",
];

const ChatBot = () => {
  const location = useLocation();
  const isProductPage = location.pathname.startsWith("/product/");
  // Checkout is a form: nothing floats over it. On a product page the phone
  // already has its own buy bar and a WhatsApp button in the page.
  const isCheckout = location.pathname.startsWith("/checkout");
  const dockVisibility = isCheckout
    ? "hidden"
    : isProductPage
      ? "hidden md:flex"
      : "flex";
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content:
        "أهلاً بيك في Mobile Magic! 👋\nأنا مساعدك الذكي، اقدر أرشحلك أفضل جراب أو شاحن أو سماعة لموبايلك حسب ميزانيتك.",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const dockRef = useRef<HTMLDivElement>(null);
  // On the shop the dock floats over the product grid, so it has to move out of
  // the way rather than sit on a card's add button.
  const isListingPage = location.pathname === "/shop";
  const [dockBlocked, setDockBlocked] = useState(false);

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, open]);

  useEffect(() => {
    if (!isListingPage || dockVisibility === "hidden") {
      setDockBlocked(false);
      return;
    }
    let timer = 0;

    const coversAddButton = () => {
      const dock = dockRef.current;
      if (!dock) return false;
      const d = dock.getBoundingClientRect();
      if (d.width === 0 || d.height === 0) return false;
      return Array.from(document.querySelectorAll<HTMLElement>("[data-add-to-cart]")).some((el) => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return false;
        if (r.bottom <= 0 || r.top >= window.innerHeight) return false;
        return !(r.right <= d.left || r.left >= d.right || r.bottom <= d.top || r.top >= d.bottom);
      });
    };

    // Step aside while the grid moves under the dock, then settle: at rest it is
    // shown only when it covers no add button.
    const onScroll = () => {
      setDockBlocked(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setDockBlocked(coversAddButton()), 250);
    };

    const evaluate = () => setDockBlocked(coversAddButton());

    evaluate();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", evaluate);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", evaluate);
      window.clearTimeout(timer);
    };
  }, [isListingPage, dockVisibility]);

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || loading) return;

    const userMsg: Message = { role: "user", content: text };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    if (!textOverride) setInput("");

    // Returns and exchanges are answered here, in the published statutory
    // wording, instead of being sent to the assistant for a paraphrase.
    if (isReturnsQuestion(text)) {
      setMessages((prev) => [...prev, { role: "assistant", content: returnsAnswer() }]);
      return;
    }

    setLoading(true);

    try {
      const { data, error } = await supabase.functions.invoke("chat", {
        body: { messages: newMessages.map((m) => ({ role: m.role, content: m.content })) },
      });

      if (error) throw error;

      const reply = data?.reply || (await buildLocalCatalogFallback(text));
      setMessages((prev) => [...prev, { role: "assistant", content: reply }]);
    } catch (e) {
      console.error("Chat error:", e);
      const fallback = await buildLocalCatalogFallback(text);
      setMessages((prev) => [...prev, { role: "assistant", content: fallback }]);
    } finally {
      setLoading(false);
    }
  };

  const dockBottomClass = "bottom-20 md:bottom-6";
  const windowBottomClass = isProductPage ? "bottom-52 md:bottom-24" : "bottom-36 md:bottom-24";

  return (
    <>
      {/* Unified Floating Action Dock (WhatsApp + AI Assistant) */}
      <div
        ref={dockRef}
        className={`fixed ${dockBottomClass} left-3 md:left-6 z-40 ${dockVisibility} flex-row items-center gap-2 sm:gap-2.5 transition-opacity duration-200 ${
          dockBlocked && !open ? "opacity-0 pointer-events-none" : "opacity-100"
        }`}
      >
        <a
          href={buildWhatsAppUrl("أهلاً Mobile Magic، محتاج مساعدة في اختيار منتج")}
          target="_blank"
          rel="noopener noreferrer"
          className="flex w-11 h-11 md:w-14 md:h-14 rounded-full items-center justify-center shadow-lg hover:scale-105 active:scale-95 transition text-white"
          aria-label="تواصل عبر واتساب"
          style={{ backgroundColor: "#25D366" }}
        >
          <svg viewBox="0 0 32 32" width="22" height="22" fill="currentColor" aria-hidden="true">
            <path d="M16.004 0h-.008C7.174 0 0 7.176 0 16c0 3.5 1.129 6.744 3.047 9.379L1.054 31.49l6.32-2.03A15.89 15.89 0 0 0 16.004 32C24.826 32 32 24.822 32 16S24.826 0 16.004 0zm9.335 22.594c-.39 1.098-1.934 2.01-3.175 2.276-.85.18-1.96.324-5.696-1.224-4.778-1.98-7.852-6.838-8.09-7.154-.228-.316-1.916-2.55-1.916-4.864 0-2.314 1.213-3.45 1.643-3.924.39-.43 1.028-.634 1.64-.634.198 0 .376.01.536.018.472.02.708.048 1.02.786.39.924 1.34 3.27 1.457 3.508.12.238.238.554.078.87-.15.326-.278.47-.516.742-.238.272-.464.48-.702.772-.218.256-.464.53-.198.98.266.448 1.184 1.954 2.542 3.166 1.744 1.556 3.214 2.04 3.67 2.264.39.192.856.156 1.134-.148.35-.388.782-.918 1.222-1.442.312-.374.706-.42 1.132-.252.432.162 2.736 1.292 3.204 1.528.468.238.78.352.894.55.112.198.112 1.15-.278 2.248z" />
          </svg>
        </a>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="w-11 h-11 md:w-14 md:h-14 rounded-full bg-primary hover:bg-primary-dark text-primary-foreground flex items-center justify-center shadow-float hover:scale-105 active:scale-95 transition"
          aria-label={open ? "إغلاق المساعد الذكي" : "فتح المساعد الذكي"}
          aria-expanded={open}
        >
          {open ? <X size={22} /> : <Bot size={22} />}
        </button>
      </div>

      {/* Chat Window */}
      {open && (
        <div
          role="dialog"
          aria-label="مساعد Mobile Magic الذكي"
          className={`fixed ${windowBottomClass} left-3.5 md:left-6 z-50 w-[350px] max-w-[calc(100vw-1.75rem)] bg-card border border-border rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-slide-up`}
          style={{ height: "440px", maxHeight: "65vh" }}
        >
          {/* Header */}
          <div className="surface-dark text-white px-4 py-3.5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center">
                <Sparkles size={18} />
              </div>
              <div>
                <div className="font-bold text-sm">مساعد Mobile Magic</div>
                <div className="text-[11px] text-white/70 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-success inline-block" />
                  متاح للمساعدة الفورية
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="إغلاق المحادثة"
              className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center transition"
            >
              <X size={18} />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-background/50">
            {messages.map((msg, i) => (
              <div
                key={i}
                className={`flex ${msg.role === "user" ? "justify-start" : "justify-end"}`}
              >
                <div
                  className={`max-w-[84%] px-3.5 py-2.5 rounded-2xl text-sm whitespace-pre-wrap leading-relaxed ${
                    msg.role === "user"
                      ? "bg-primary text-primary-foreground rounded-tr-sm"
                      : "bg-card border border-border text-foreground rounded-tl-sm shadow-sm"
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}

            {messages.length === 1 && !loading && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendMessage(prompt)}
                    className="text-xs font-semibold px-3 py-1.5 rounded-full bg-card border border-border hover:border-primary hover:text-primary transition"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            {loading && (
              <div className="flex justify-end">
                <div className="bg-card border border-border text-muted-foreground px-3.5 py-2 rounded-2xl text-xs font-semibold">
                  <span className="animate-pulse">جاري الكتابة...</span>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <div className="border-t border-border p-3 bg-card flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && sendMessage()}
              placeholder="اكتب سؤالك عن أي منتج..."
              className="flex-1 bg-muted rounded-xl px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/30"
              dir="rtl"
            />
            <button
              type="button"
              onClick={() => sendMessage()}
              disabled={loading || !input.trim()}
              aria-label="إرسال الرسالة"
              className="w-10 h-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center disabled:opacity-45 transition hover:bg-primary-dark flex-shrink-0"
            >
              <Send size={16} />
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export default ChatBot;
