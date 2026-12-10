import { Link } from "react-router-dom";
import { ArrowLeft, Flame, ShieldCheck, Truck, PackageCheck } from "lucide-react";
import { STORE_CONFIG } from "@/lib/catalog";
import { useCategories, useProductCount } from "@/hooks/useCatalog";
import heroBgWebp from "@/assets/hero-bg.webp";
import heroBgMobileWebp from "@/assets/hero-bg-mobile.webp";

const HeroSection = () => {
  const { data: categories = [] } = useCategories();
  const { data: productCount } = useProductCount();

  return (
    <section className="relative overflow-hidden surface-dark">
      {/* Optimized Responsive Hero Background */}
      <div className="absolute inset-0">
        <picture>
          <source media="(max-width: 768px)" srcSet={heroBgMobileWebp} type="image/webp" />
          <img
            src={heroBgWebp}
            alt="إكسسوارات الموبايل الأصلية من Mobile Magic - سماعات وشواحن لاسلكية"
            width={1920}
            height={1071}
            loading="eager"
            fetchPriority="high"
            decoding="async"
            className="w-full h-full object-cover object-left md:object-center opacity-85"
          />
        </picture>
        {/* RTL-correct overlay: dark readable backdrop on the RIGHT (text side), clear product showcase on the LEFT */}
        <div className="absolute inset-0 bg-gradient-to-l from-[#091224]/95 via-[#0b1830]/82 to-[#091224]/30" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#091224]/80 via-transparent to-transparent md:hidden" />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 py-14 sm:py-20 lg:py-24">
        <div className="max-w-xl">
          {/* Eyebrow Pill */}
          <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-md border border-white/15 text-white px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold mb-6">
            <ShieldCheck size={16} className="text-secondary" />
            <span>متجر إكسسوارات الموبايل الأصلية في مصر</span>
          </div>

          {/* Crisp High-Contrast Headline */}
          <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-[54px] font-black text-white leading-[1.2] tracking-tight mb-5">
            كل اللي موبايلك{" "}
            <span className="block gradient-text mt-1">محتاجه في مكان واحد</span>
          </h1>

          <p className="text-white/85 font-medium text-base sm:text-lg mb-8 leading-relaxed max-w-lg">
            جرابات MagSafe، باور بانك وشواحن سريعة GaN، سماعات أصلية، واسكرينات 9H بأفضل سعر في مصر مع ضمان استبدال حقيقي والدفع عند الاستلام.
          </p>

          {/* Primary & Secondary CTAs */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5">
            <Link
              to="/shop"
              className="inline-flex items-center justify-center gap-2.5 bg-primary hover:bg-primary-dark text-white font-bold min-h-[52px] px-8 rounded-xl shadow-float transition transform hover:-translate-y-0.5 text-base"
            >
              <span>تسوق جميع المنتجات</span>
              <ArrowLeft size={18} />
            </Link>

            <Link
              to="/shop?deals=true"
              className="inline-flex items-center justify-center gap-2 bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/20 text-white font-bold min-h-[52px] px-6 rounded-xl transition text-base"
            >
              <Flame size={18} className="text-amber-300" />
              <span>أقوى عروض اليوم</span>
            </Link>
          </div>

          {/* Honest Data-Backed Store Facts */}
          <div className="mt-10 pt-6 border-t border-white/15 grid grid-cols-3 gap-4 max-w-md">
            <div>
              <div className="text-xl sm:text-2xl font-black text-white tabular-price flex items-center gap-1.5">
                <PackageCheck size={18} className="text-secondary hidden sm:inline" />
                {productCount ? `+${productCount}` : "—"}
              </div>
              <div className="text-xs text-white/70 font-medium mt-0.5">منتج أصلي متوفر</div>
            </div>
            <div>
              <div className="text-xl sm:text-2xl font-black text-white tabular-price">
                {categories.length > 0 ? categories.length : "—"} أقسام
              </div>
              <div className="text-xs text-white/70 font-medium mt-0.5">لكل أنواع الموبايلات</div>
            </div>
            <div>
              <div className="text-xl sm:text-2xl font-black text-white tabular-price flex items-center gap-1.5">
                <Truck size={18} className="text-secondary hidden sm:inline" />
                +{STORE_CONFIG.freeShippingThreshold}
              </div>
              <div className="text-xs text-white/70 font-medium mt-0.5">ج.م شحن مجاني</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
