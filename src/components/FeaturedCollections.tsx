import { Link } from "react-router-dom";
import { ArrowLeft, Zap, Headphones, Shield, MessageCircle, BadgePercent } from "lucide-react";
import {
  buildWhatsAppUrl,
  formatPrice,
} from "@/lib/catalog";
import { useBrandFacets, useCategoryMinPrices, useTopDeals } from "@/hooks/useCatalog";
import ProductCard from "@/components/ProductCard";
import powerbankImg from "@/assets/products/powerbank-lito.png";
import powerbankWebp from "@/assets/products/powerbank-lito.webp";
import earbudsImg from "@/assets/products/earbuds.png";
import earbudsWebp from "@/assets/products/earbuds.webp";
import clearCaseImg from "@/assets/products/clear-case.png";
import clearCaseWebp from "@/assets/products/clear-case.webp";

const COLLECTION_SLUGS = {
  power: ["chargers", "power-banks", "cables-adapters"],
  audio: ["audio"],
  protection: ["mobile-cases", "screen-protectors"],
};

const FeaturedCollections = () => {
  const { data: minPrices } = useCategoryMinPrices([
    ...COLLECTION_SLUGS.power,
    ...COLLECTION_SLUGS.audio,
    ...COLLECTION_SLUGS.protection,
  ]);
  const { data: brands = [] } = useBrandFacets();
  const { data: deals = [] } = useTopDeals(12);

  const startingFrom = (slugs: string[]) => {
    const prices = slugs
      .map((slug) => minPrices?.[slug])
      .filter((price): price is number => typeof price === "number" && price > 0);
    return prices.length > 0 ? Math.min(...prices) : null;
  };

  const collections = [
    {
      title: "الشحن السريع والطاقة",
      subtitle: "باور بانك وشواحن GaN وكابلات أصلية تشحن موبايلك بأمان",
      price: startingFrom(COLLECTION_SLUGS.power),
      to: "/shop?category=power-banks",
      image: powerbankImg, webp: powerbankWebp,
      icon: Zap,
      accent: "from-blue-600/10 to-cyan-500/10 border-blue-200/70",
    },
    {
      title: "عالم الصوتيات والسماعات",
      subtitle: "سماعات بلوتوث لاسلكية وعزل ضوضاء وهاند فري لصوت نقي",
      price: startingFrom(COLLECTION_SLUGS.audio),
      to: "/shop?category=audio",
      image: earbudsImg, webp: earbudsWebp,
      icon: Headphones,
      accent: "from-indigo-600/10 to-sky-500/10 border-indigo-200/70",
    },
    {
      title: "حماية كاملة لموبايلك",
      subtitle: "جرابات MagSafe و 3D كاندي واسكرينات زجاج مقوى 9H",
      price: startingFrom(COLLECTION_SLUGS.protection),
      to: "/shop?category=mobile-cases",
      image: clearCaseImg, webp: clearCaseWebp,
      icon: Shield,
      accent: "from-cyan-600/10 to-emerald-500/10 border-emerald-200/70",
    },
  ];

  // The first four deals are already shown in the flash sale strip above.
  const moreDeals = deals.slice(4, 12);

  return (
    <>
      {/* Curated Collections Spotlight */}
      <section className="py-12 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-7">
          <span className="text-xs font-bold text-primary uppercase tracking-wider">
            مجموعات مختارة
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold text-foreground mt-1">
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
                {col.price !== null && (
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-primary bg-white/90 border border-primary/15 px-2.5 py-1 rounded-full mb-3 tabular-price">
                    <col.icon size={13} />
                    تبدأ من {formatPrice(col.price)}
                  </span>
                )}
                <h3 className="text-lg sm:text-xl font-bold text-foreground group-hover:text-primary transition">
                  {col.title}
                </h3>
                <p className="text-xs sm:text-sm text-muted-foreground mt-1.5 leading-relaxed">
                  {col.subtitle}
                </p>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-primary mt-4">
                  <span>تصفح المجموعة</span>
                  <ArrowLeft size={14} className="group-hover:-translate-x-1 transition-transform" />
                </span>
              </div>

              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-white p-3 shadow-sm border border-border/60 flex-shrink-0 flex items-center justify-center">
                <picture className="contents">
                  <source type="image/webp" srcSet={col.webp} />
                  <img
                    src={col.image}
                    alt={col.title}
                    width={112}
                    height={112}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-500"
                  />
                </picture>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* More deals, distinct from the flash sale strip */}
      {moreDeals.length > 0 && (
        <section className="py-12 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-2">
          <div className="flex items-end justify-between gap-4 mb-7">
            <div>
              <span className="text-xs font-bold text-primary uppercase tracking-wider inline-flex items-center gap-1">
                <BadgePercent size={14} /> عروض إضافية
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-foreground mt-1">
                منتجات عليها خصم حالياً
              </h2>
            </div>
            <Link
              to="/shop?deals=true"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-primary hover:text-primary-dark transition flex-shrink-0"
            >
              <span>عرض الكل</span>
              <ArrowLeft size={16} />
            </Link>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
            {moreDeals.map((product) => (
              <ProductCard key={product.sku} product={product} />
            ))}
          </div>
        </section>
      )}

      {/* Brands Showcase Strip */}
      {brands.length > 0 && (
        <section className="py-10 bg-card border-y border-border/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-6">
              <h2 className="text-xl sm:text-2xl font-bold text-foreground">
                تسوق حسب الماركة الأصلية
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                نختار لك أشهر العلامات التجارية الموثوقة بضمان حقيقي
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2.5 sm:gap-3">
              {brands.map((brand) => (
                <Link
                  key={brand.name}
                  to={`/shop?q=${encodeURIComponent(brand.name)}`}
                  className="px-4 py-2.5 rounded-xl bg-background border border-border hover:border-primary hover:bg-primary/5 hover:text-primary transition text-sm font-bold text-foreground inline-flex items-center gap-2"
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
      )}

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
              <h2 className="text-2xl sm:text-3xl font-bold text-white">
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
