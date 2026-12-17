import { MessageCircle, PackageCheck, ShieldCheck } from "lucide-react";
import SEO from "@/components/SEO";
import { STORE_CONFIG, buildWhatsAppUrl } from "@/lib/catalog";
import {
  RETURN_EXCEPTIONS as exceptions,
  RETURN_EXCEPTIONS_CLOSING,
  RETURN_RIGHTS as rights,
  RETURNS_LAW_LINE,
} from "@/lib/returns-policy";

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
    title: "هنمشي في الإجراء",
    body: "هنرد عليك، ونستبدل أو نرد المبلغ خلال أسبوع.",
  },
];

const Returns = () => (
  <div className="max-w-3xl mx-auto px-4 py-10 sm:py-14">
    <SEO
      title="الاستبدال والاسترجاع | Mobile Magic"
      description="الاستبدال والاسترجاع في Mobile Magic حسب قانون حماية المستهلك: استبدال أو استرجاع خلال 14 يوم من غير سبب وبدون مصاريف، وخلال 30 يوم لو فيه عيب أو المنتج غير مطابق، مع الحالات اللي استثناها القانون."
      canonicalPath="/returns"
    />

    <h1 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">
      الاستبدال والاسترجاع
    </h1>

    <p className="text-[15px] sm:text-base text-muted-foreground leading-relaxed mb-8">
      {RETURNS_LAW_LINE}
    </p>

    <div className="rounded-2xl border border-border bg-card p-5 shadow-soft mb-4">
      <div className="flex items-center gap-2 mb-4">
        <ShieldCheck size={18} className="text-primary flex-shrink-0" />
        <h2 className="font-bold text-base text-foreground">
          حقوقك في الاستبدال والاسترجاع
        </h2>
      </div>
      <ul className="space-y-3.5">
        {rights.map((item) => (
          <li key={item.title}>
            <p className="font-bold text-[13px] text-foreground">{item.title}</p>
            <p className="text-[13px] text-muted-foreground leading-relaxed">{item.body}</p>
          </li>
        ))}
        <li>
          <p className="font-bold text-[13px] text-foreground">
            الحالات اللي القانون استثناها من حق الـ14 يوم
          </p>
          <ol className="mt-1.5 space-y-1 list-decimal list-inside">
            {exceptions.map((line) => (
              <li
                key={line}
                className="text-[13px] text-muted-foreground leading-relaxed"
              >
                {line}
              </li>
            ))}
          </ol>
          <p className="mt-2 text-[13px] text-muted-foreground leading-relaxed">
            {RETURN_EXCEPTIONS_CLOSING}
          </p>
        </li>
      </ul>
    </div>

    <div className="rounded-2xl border border-border bg-card p-5 shadow-soft mb-4">
      <div className="flex items-center gap-2 mb-4">
        <MessageCircle size={18} className="text-primary flex-shrink-0" />
        <h2 className="font-bold text-base text-foreground">إزاي تبدأ</h2>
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
        href={buildWhatsAppUrl("أهلاً Mobile Magic، عايز أستبدل أو أرجّع منتج")}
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

    <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
      <div className="flex items-center gap-2">
        <PackageCheck size={18} className="text-primary flex-shrink-0" />
        <p className="text-[13px] text-muted-foreground leading-relaxed">
          لو حصل خلاف على وجود عيب في المنتج، من حقك تقدّم شكوى لجهاز حماية
          المستهلك، وهو اللي بيفحص الشكوى ويصدر قرار ملزم.
        </p>
      </div>
      <p className="text-[13px] text-muted-foreground leading-relaxed">
        نصيحة: احتفظ بالعلبة والملحقات لحد ما تتأكد إن كل حاجة تمام، ده بيسهّل
        الاستبدال.
      </p>
    </div>
  </div>
);

export default Returns;
