import { MessageCircle, PackageCheck, ShieldCheck } from "lucide-react";
import SEO from "@/components/SEO";
import { STORE_CONFIG, buildWhatsAppUrl } from "@/lib/catalog";

const policy = [
  {
    title: "عندك 14 يوم",
    body: "من يوم ما الشحنة توصلك، تقدر تطلب استبدال.",
  },
  {
    title: "الحالات اللي بنستبدل فيها",
    body: "لو المنتج فيه عيب صناعة، أو لو اللي وصلك مختلف عن اللي طلبته. تغيير الرأي مش من ضمن الاستبدال.",
  },
  {
    title: "شحن الإرجاع",
    body: "على العميل، إلا لو المشكلة من عندنا — عيب صناعة أو منتج مختلف — فالشحن علينا.",
  },
  {
    title: "استبدال بس",
    body: "مفيش استرجاع فلوس.",
  },
  {
    title: "المنتج المفتوح أو المستخدم",
    body: "مش بنقبله، إلا لو فيه عيب.",
  },
];

const steps = [
  {
    title: "كلّمنا على واتساب",
    body: `ابعتلنا على ${STORE_CONFIG.whatsappDisplay} وقولنا رقم الطلب.`,
  },
  {
    title: "ابعت صورة",
    body: "صورة للمنتج والعلبة زي ما وصلوك.",
  },
  {
    title: "هنرد عليك",
    body: "هنراجع الحالة ونقولك الخطوة الجاية.",
  },
];

const Returns = () => (
  <div className="max-w-3xl mx-auto px-4 py-10 sm:py-14">
    <SEO
      title="الاستبدال والاسترجاع | Mobile Magic"
      description="سياسة استبدال Mobile Magic: 14 يوم من الاستلام، عيب صناعة أو منتج مختلف عن المطلوب، شحن الإرجاع على العميل إلا لو المشكلة من عندنا، استبدال بدون استرجاع فلوس."
      canonicalPath="/returns"
    />

    <h1 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">
      الاستبدال والاسترجاع
    </h1>

    <p className="text-[15px] sm:text-base text-muted-foreground leading-relaxed mb-8">
      في Mobile Magic عندنا ضمان استبدال حقيقي على المنتجات، وبنفحص الطلب قبل
      الشحن عشان يوصلك سليم. ودي تفاصيل الاستبدال بالظبط.
    </p>

    <div className="rounded-2xl border border-border bg-card p-5 shadow-soft mb-4">
      <div className="flex items-center gap-2 mb-4">
        <ShieldCheck size={18} className="text-primary flex-shrink-0" />
        <h2 className="font-bold text-base text-foreground">سياسة الاستبدال</h2>
      </div>
      <ul className="space-y-3.5">
        {policy.map((item) => (
          <li key={item.title}>
            <p className="font-bold text-[13px] text-foreground">{item.title}</p>
            <p className="text-[13px] text-muted-foreground leading-relaxed">{item.body}</p>
          </li>
        ))}
      </ul>
    </div>

    <div className="rounded-2xl border border-border bg-card p-5 shadow-soft mb-4">
      <div className="flex items-center gap-2 mb-4">
        <MessageCircle size={18} className="text-primary flex-shrink-0" />
        <h2 className="font-bold text-base text-foreground">إزاي تطلب استبدال</h2>
      </div>
      <ol className="space-y-3.5">
        {steps.map((step, index) => (
          <li key={step.title} className="flex items-start gap-3">
            <span className="w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center flex-shrink-0 tabular-price">
              {index + 1}
            </span>
            <div>
              <p className="font-bold text-[13px] text-foreground">{step.title}</p>
              <p className="text-[13px] text-muted-foreground leading-relaxed">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <a
        href={buildWhatsAppUrl("أهلاً Mobile Magic، عايز أطلب استبدال لمنتج")}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-5 inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#25D366] hover:bg-[#1fb85a] text-white font-bold text-sm transition"
      >
        <MessageCircle size={17} />
        <span>واتساب</span>
        <span dir="ltr" className="text-xs opacity-95">
          {STORE_CONFIG.whatsappDisplay}
        </span>
      </a>
    </div>

    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center gap-2">
        <PackageCheck size={18} className="text-primary flex-shrink-0" />
        <p className="text-[13px] text-muted-foreground leading-relaxed">
          احتفظ بالعلبة والملحقات اللي جت مع المنتج لحد ما تتأكد إن كل حاجة تمام.
        </p>
      </div>
    </div>
  </div>
);

export default Returns;
