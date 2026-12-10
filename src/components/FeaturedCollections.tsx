import { Link } from "react-router-dom";
import { ArrowLeft, Zap, Headphones, Shield, MessageCircle, Award } from "lucide-react";
import { products } from "@/data/products";
import {
  getBestSellers,
  getTopDeals,
  getAllBrands,
  formatPrice,
  buildWhatsAppUrl,
} from "@/lib/catalog";
import ProductCard from "@/components/ProductCard";
import powerbankImg from "@/assets/products/powerbank-lito.png";
import earbudsImg from "@/assets/products/earbuds.png";
import clearCaseImg from "@/assets/products/clear-case.png";

const topDealIds = getTopDeals(4).map((p) => p.id);
const bestSellers = getBestSellers(8, topDealIds);
const allBrands = getAllBrands();

const minPriceByCategories = (cats: string[]) =>
  Math.min(...products.filter((p) => cats.includes(p.category)).map((p) => p.price));

const collections = [
  {
    title: "الشحن السريع والطاقة",
    subtitle: "باور بانك وشواحن GaN وكابلات أصلية تشحن موبايلك بأمان",
    badge: `تبدأ من ${formatPrice(minPriceByCategories(["chargers", "powerbanks", "cables"]))}`,
    to: "/shop?category=powerbanks",
    image: powerbankImg,
    icon: Zap,
    accent: "from-blue-600/10 to-cyan-500/10 border-blue-200/70",
  },
  {
    title: "عالم الصوتيات والسماعات",
    subtitle: "سماعات بلوتوث لاسلكية وعزل ضوضاء وهاند فري لصوت نقي",
    badge: `تبدأ من ${formatPrice(minPriceByCategories(["earbuds", "handsfree"]))}`,
    to: "/shop?category=earbuds",
    image: earbudsImg,
    icon: Headphones,
    accent: "from-indigo-600/10 to-sky-500/10 border-indigo-200/70",
  },
  {
    title: "حماية كاملة لموبايلك",
    subtitle: "جرابات MagSafe و 3D كاندي واسكرينات زجاج مقوى 9H",
    badge: `تبدأ من ${formatPrice(minPriceByCategories(["cases", "screens"]))}`,
    to: "/shop?category=cases",
    image: clearCaseImg,
    icon: Shield,
    accent: "from-cyan-600/10 to-emerald-500/10 border-cyan-200/70",
  },
];

const FeaturedCollections = () => {
  return (
    <>
      {/* Curated Collections Spotlight */}
      <section className="py-12 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-7">
          <span className="text-xs font-extrabold text-primary uppercase tracking-wider">
            مجموعات مختارة
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-foreground mt-1">
            اكتشف احتياجات موبايلك
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {collections.map((col) => (
            <Link
              key={col.title}
              to={col.to}
              className={`group relative rounded-2xl border bg-gradient-to-br ${col.accent} bg-card p-6 flex items-center justify-between gap-4 overflow-hidden shadow-soft hover:shadow-card-hover hover:-translate-y-0.5 transition-all duration-300`}
            >
              <div className="flex-1 min-w-0 z-10">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-primary bg-white/90 border border-primary/15 px-2.5 py-1 rounded-full mb-3 tabular-price">
                  <col.icon size={13} />
                  {col.badge}
                </span>
                <h3 className="text-lg sm:text-xl font-black text-foreground group-hover:text-primary transition leading-snug">
                  {col.title}
                </h3>
                <p className="text-xs sm:text-sm text-muted-foreground mt-1.5 leading-relaxed">
                  {col.subtitle}
                </p>
                <span className="inline-flex items-center gap-1 text-xs font-extrabold text-primary mt-4">
                  <span>تصفح المجموعة</span>
                  <ArrowLeft size={14} className="group-hover:-translate-x-1 transition-transform" />
                </span>
              </div>

              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-white p-3 shadow-sm border border-border/60 flex-shrink-0 flex items-center justify-center">
                <img
                  src={col.image}
                  alt={col.title}
                  width={112}
                  height={112}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-500"
                />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Best Sellers (Zero Duplicates with Top Deals) */}
      <section className="py-12 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-2">
        <div className="flex items-end justify-between gap-4 mb-7">
          <div>
            <span className="text-xs font-extrabold text-primary uppercase tracking-wider inline-flex items-center gap-1">
              <Award size={14} /> اختيار العملاء
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-foreground mt-1">
              الأكثر مبيعاً
            </h2>
          </div>
          <Link
            to="/shop?sort=best-selling"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-primary hover:text-primary-dark transition flex-shrink-0"
          >
            <span>عرض الكل</span>
            <ArrowLeft size={16} />
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
          {bestSellers.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* Brands Showcase Strip */}
      <section className="py-10 bg-card border-y border-border/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-6">
            <h2 className="text-xl sm:text-2xl font-black text-foreground">
              تسوق حسب الماركة الأصلية
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1">
              نختار لك أشهر العلامات التجارية الموثوقة بضمان حقيقي
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2.5 sm:gap-3">
            {allBrands.map((brand) => (
              <Link
                key={brand.name}
                to={`/shop?brand=${encodeURIComponent(brand.name)}`}
                className="px-4 py-2.5 rounded-xl bg-background border border-border hover:border-primary hover:bg-primary/5 hover:text-primary transition text-sm font-extrabold text-foreground inline-flex items-center gap-2"
              >
                <span>{brand.name}</span>
                <span className="text-[11px] font-semibold text-muted-foreground bg-muted px-1.5 py-0.5 rounded-md tabular-price">
                  {brand.count}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* WhatsApp Concierge & Conversion Strip */}
      <section className="py-12 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="surface-dark rounded-3xl p-7 sm:p-10 relative overflow-hidden border border-white/10">
          <div className="absolute -left-20 -top-20 w-64 h-64 rounded-full bg-primary/25 blur-3xl pointer-events-none" />
          <div className="absolute -right-16 -bottom-20 w-64 h-64 rounded-full bg-secondary/20 blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="max-w-xl">
              <span className="inline-block text-xs font-bold text-secondary bg-secondary/15 px-3 py-1 rounded-full mb-3">
                مساعدة سريعة قبل الشراء
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-white leading-snug">
                مش متأكد أي جراب أو شاحن مناسب لموبايلك؟
              </h2>
              <p className="text-white/75 text-sm sm:text-base mt-2 leading-relaxed">
                ابعتلنا نوع موبايلك على واتساب أو اسأل المساعد الذكي، وفريقنا هيرشحلك الأنسب بأفضل سعر مع إمكانية الطلب المباشر.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto flex-shrink-0">
              <a
                href={buildWhatsAppUrl("أهلاً Mobile Magic، عايز مساعدة في اختيار إكسسوارات لموبايلي")}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 rounded-xl bg-[#25D366] hover:bg-[#1fb85a] text-white font-bold text-sm sm:text-base transition"
              >
                <MessageCircle size={19} />
                <span>اسألنا على واتساب</span>
              </a>
              <Link
                to="/shop"
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white font-bold text-sm sm:text-base transition"
              >
                <span>تصفح المتجر</span>
                <ArrowLeft size={17} />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
};

export default FeaturedCollections;
