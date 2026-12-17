import { Clock, Facebook, Instagram, MapPin, MessageCircle, Phone, ShoppingBag } from "lucide-react";
import SEO from "@/components/SEO";
import DraftNote from "@/components/DraftNote";
import { STORE_CONFIG, buildWhatsAppUrl } from "@/lib/catalog";

const Contact = () => (
  <div className="max-w-3xl mx-auto px-4 py-10 sm:py-14">
    <SEO
      title="تواصل معنا | Mobile Magic"
      description="تواصل مع Mobile Magic على واتساب 0100 126 6115 للاستفسار عن منتج أو طلب، أو اطلب مباشرة من المتجر بالدفع عند الاستلام."
      canonicalPath="/contact"
    />

    <h1 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">تواصل معنا</h1>

    <p className="text-[15px] sm:text-base text-muted-foreground leading-relaxed mb-8">
      أسرع طريقة للتواصل معانا واتساب. اسأل عن أي منتج، أو تابع حالة طلبك.
    </p>

    <div className="rounded-2xl border border-border bg-card p-5 shadow-soft mb-4">
      <div className="flex items-center gap-2 mb-2">
        <Phone size={18} className="text-primary flex-shrink-0" />
        <h2 className="font-bold text-base text-foreground">واتساب خدمة العملاء</h2>
      </div>
      <p dir="ltr" className="text-2xl font-bold text-price tabular-price mb-4">
        {STORE_CONFIG.whatsappDisplay}
      </p>
      <a
        href={buildWhatsAppUrl("أهلاً Mobile Magic، عندي استفسار")}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#25D366] hover:bg-[#1fb85a] text-white font-bold text-sm transition"
      >
        <MessageCircle size={17} />
        <span>افتح محادثة واتساب</span>
      </a>
    </div>

    <div className="rounded-2xl border border-border bg-card p-5 shadow-soft mb-4">
      <div className="flex items-center gap-2 mb-2">
        <ShoppingBag size={18} className="text-primary flex-shrink-0" />
        <h2 className="font-bold text-base text-foreground">الطلبات</h2>
      </div>
      <p className="text-[13px] text-muted-foreground leading-relaxed">
        اطلب من الموقع، والدفع عند الاستلام. سعر الشحن بيتحدد حسب المحافظة وبيظهر
        في صفحة إتمام الطلب قبل ما تأكد.
      </p>
    </div>

    <div className="rounded-2xl border border-border bg-card p-5 shadow-soft mb-6">
      <h2 className="font-bold text-base text-foreground mb-3">تابعنا</h2>
      <div className="flex flex-wrap items-center gap-2.5">
        <a
          href={STORE_CONFIG.social.facebook}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-xl border border-border hover:border-primary hover:text-primary text-[13px] font-bold transition"
        >
          <Facebook size={16} />
          <span>فيسبوك</span>
        </a>
        <a
          href={STORE_CONFIG.social.instagram}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-xl border border-border hover:border-primary hover:text-primary text-[13px] font-bold transition"
        >
          <Instagram size={16} />
          <span>إنستجرام</span>
        </a>
        <a
          href={STORE_CONFIG.social.tiktok}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-xl border border-border hover:border-primary hover:text-primary text-[13px] font-bold transition"
        >
          <span>تيك توك</span>
        </a>
      </div>
    </div>

    <div className="space-y-3">
      <p className="text-xs font-bold text-muted-foreground">
        البنود دي محتاجة قرارك قبل النشر (مش جزء من نص الصفحة النهائي):
      </p>
      <DraftNote>
        <span className="inline-flex items-center gap-1.5">
          <Clock size={14} /> مواعيد الرد على واتساب (مثال: من 10 ص لـ 10 م)؟
        </span>
      </DraftNote>
      <DraftNote>
        <span className="inline-flex items-center gap-1.5">
          <MapPin size={14} /> فيه عنوان أو مقر تحب ننشره؟ لو لأ، السطر ده يتشال.
        </span>
      </DraftNote>
      <DraftNote>فيه رقم تاني (خط أرضي أو رقم للطلبات) تحب يظهر على الصفحة؟</DraftNote>
    </div>
  </div>
);

export default Contact;
