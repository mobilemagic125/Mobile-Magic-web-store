import { Truck, ShieldCheck, Headphones, Banknote } from "lucide-react";
import { STORE_CONFIG } from "@/lib/catalog";

const pillars = [
  {
    icon: Banknote,
    title: "الدفع عند الاستلام",
    subtitle: "اطلب بأمان وادفع كاش وقت استلام شحنتك",
  },
  {
    icon: Truck,
    title: "شحن سريع لكل مصر",
    subtitle: `مجاني للطلبات فوق ${STORE_CONFIG.freeShippingThreshold} ج.م`,
  },
  {
    icon: ShieldCheck,
    title: "ضمان استبدال حقيقي",
    subtitle: "منتجات أصلية 100% وفحص قبل الشحن",
  },
  {
    icon: Headphones,
    title: "دعم فوري عبر واتساب",
    subtitle: "فريقنا جاهز يساعدك تختار الأنسب لموبايلك",
  },
];

const TrustBanner = () => {
  return (
    <section aria-label="مميزات التسوق من Mobile Magic" className="bg-card border-b border-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {pillars.map((item) => (
            <div
              key={item.title}
              className="flex items-start gap-3 sm:gap-3.5 p-2.5 sm:p-3 rounded-2xl hover:bg-muted/50 transition"
            >
              <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center flex-shrink-0">
                <item.icon size={21} />
              </div>
              <div className="min-w-0">
                <h2 className="text-xs sm:text-sm font-extrabold text-foreground leading-snug">
                  {item.title}
                </h2>
                <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5 leading-relaxed">
                  {item.subtitle}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default TrustBanner;
