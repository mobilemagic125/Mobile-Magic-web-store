import { Banknote, MessageCircle, PackageCheck, ShieldCheck, Truck } from "lucide-react";
import SEO from "@/components/SEO";
import DraftNote from "@/components/DraftNote";
import { STORE_CONFIG, buildWhatsAppUrl } from "@/lib/catalog";

const points = [
  {
    icon: PackageCheck,
    title: "بنفحص الطلب قبل الشحن",
    body: "كل طلب بيتفحص قبل ما يطلع من عندنا.",
  },
  {
    icon: Truck,
    title: "شحن لكل محافظات مصر",
    body: "27 محافظة. القاهرة والجيزة خلال 24-48 ساعة، وباقي المحافظات من 2 لـ 5 أيام عمل حسب المحافظة.",
  },
  {
    icon: Banknote,
    title: "الدفع عند الاستلام",
    body: "بتدفع كاش لما الشحنة توصلك.",
  },
  {
    icon: ShieldCheck,
    title: "ضمان استبدال حقيقي",
    body: "على المنتجات اللي بنبيعها.",
  },
];

const About = () => (
  <div className="max-w-3xl mx-auto px-4 py-10 sm:py-14">
    <SEO
      title="من نحن | Mobile Magic"
      description="Mobile Magic متجر مصري لإكسسوارات الموبايل: جرابات، شواحن سريعة، باور بانك، سماعات، كابلات واسكرينات حماية، بشحن لكل محافظات مصر والدفع عند الاستلام."
      canonicalPath="/about"
    />

    <h1 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">من نحن</h1>

    <p className="text-[15px] sm:text-base text-muted-foreground leading-relaxed mb-3">
      Mobile Magic متجر مصري لإكسسوارات الموبايل: جرابات، شواحن سريعة، باور بانك،
      سماعات، كابلات، واسكرينات حماية — من ماركات زي Anker و Joyroom و LDNIO
      و Spigen و Samsung.
    </p>
    <p className="text-[15px] sm:text-base text-muted-foreground leading-relaxed mb-8">
      في المتجر أكتر من 2300 منتج من أكتر من 60 ماركة، والطلب بيوصلك في أي محافظة
      في مصر، وتدفع كاش وقت الاستلام.
    </p>

    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mb-8">
      {points.map((point) => (
        <div key={point.title} className="rounded-2xl border border-border bg-card p-4 shadow-soft">
          <div className="flex items-center gap-2 mb-1.5">
            <point.icon size={18} className="text-primary flex-shrink-0" />
            <h2 className="font-bold text-sm text-foreground">{point.title}</h2>
          </div>
          <p className="text-[13px] text-muted-foreground leading-relaxed">{point.body}</p>
        </div>
      ))}
    </div>

    <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <h2 className="font-bold text-base text-foreground mb-1.5">تحتاج مساعدة؟</h2>
      <p className="text-[13px] text-muted-foreground leading-relaxed mb-4">
        كلّمنا على واتساب ونساعدك تختار اللي يناسب موبايلك.
      </p>
      <a
        href={buildWhatsAppUrl("أهلاً Mobile Magic، عندي استفسار عن منتج")}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#25D366] hover:bg-[#1fb85a] text-white font-bold text-sm transition"
      >
        <MessageCircle size={17} />
        <span>واتساب</span>
        <span dir="ltr" className="text-xs opacity-95">
          {STORE_CONFIG.whatsappDisplay}
        </span>
      </a>
    </div>

    <div className="mt-6">
      <DraftNote>
        تحب نضيف سطر عن بداية المتجر أو مين اللي واقف وراه (سنة التأسيس مثلاً)؟ لو
        مش عايز، السطر ده يتشال والصفحة تنزل من غيره.
      </DraftNote>
    </div>
  </div>
);

export default About;
