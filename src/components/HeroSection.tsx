import { Link } from "react-router-dom";
import { ArrowLeft, Flame, PackageCheck, ShieldCheck, Truck } from "lucide-react";
import { useCategories, useProductCount } from "@/hooks/useCatalog";
import heroBgWebp from "@/assets/hero-bg.webp";
import heroBgMobileWebp from "@/assets/hero-bg-mobile.webp";
import heroBgTabletWebp from "@/assets/hero-bg-tablet.webp";
import logo from "@/assets/logo.webp";

/**
 * The wide photo carries the shield and the wordmark painted into it, which a
 * phone's narrow crop cannot show. So below 1024px the name comes from the
 * vector lockup above the headline, and the photo stays the product shot.
 */
// lg:min-h-[681px] keeps the desktop banner at its original height, so the shield
// and wordmark painted into the photo keep their original position and scale.
const HeroSection = () => {
  const { data: categories = [] } = useCategories();
  const { data: productCount } = useProductCount();

  return (
    <section className="relative overflow-hidden surface-dark lg:min-h-[681px]">
      <div className="absolute inset-0">
        <picture>
          <source media="(max-width: 639px)" srcSet={heroBgMobileWebp} type="image/webp" />
          <source media="(max-width: 1023px)" srcSet={heroBgTabletWebp} type="image/webp" />
          <img
            src={heroBgWebp}
            alt="إكسسوارات الموبايل الأصلية من Mobile Magic - سماعات وشواحن لاسلكية"
            width={1920}
            height={1071}
            loading="eager"
            fetchPriority="high"
            decoding="async"
            className="w-full h-full object-cover object-left sm:object-center opacity-85"
          />
        </picture>
        {/* A light wash over the whole photo, then a real scrim under the type:
            the headline keeps a floor on a phone as well as on a wide screen. */}
        <div className="absolute inset-0 bg-gradient-to-l from-[#091224]/95 via-[#0b1830]/82 to-[#091224]/30" />
        <div className="absolute inset-y-0 right-0 w-full sm:w-[58%] bg-gradient-to-l from-[#081226] via-[#081226]/82 to-transparent lg:hidden" />
        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#081226]/90 to-transparent lg:hidden" />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 pt-8 pb-12 sm:py-16 lg:py-20">
        <div className="max-w-xl">
          <div className="flex items-center gap-3 mb-5 lg:hidden">
            <div className="w-12 h-12 rounded-xl bg-white p-2 flex items-center justify-center shadow-sm">
              <img src={logo} alt="Mobile Magic" className="w-full h-full object-contain" />
            </div>
            <span className="font-extrabold text-xl tracking-tight text-white leading-none">
              Mobile <span className="text-secondary">Magic</span>
            </span>
          </div>

          <h1 className="text-3xl sm:text-4xl md:text-[42px] font-bold text-white leading-[1.5] tracking-tight mb-4">
            كل اللي موبايلك{" "}
            <span className="block gradient-text pb-[0.22em] -mb-[0.22em] pt-[0.06em] -mt-[0.06em]">محتاجه في مكان واحد</span>
          </h1>

          <p className="text-white/85 font-medium text-[15px] sm:text-[17px] mb-8 leading-[1.7] max-w-lg">
            جرابات MagSafe، باور بانك وشواحن سريعة GaN، سماعات أصلية، واسكرينات 9H بأفضل سعر في مصر مع ضمان استبدال حقيقي والدفع عند الاستلام.
          </p>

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
              className="inline-flex items-center justify-center gap-2 bg-[#081226]/45 hover:bg-[#081226]/65 backdrop-blur-md border border-white/25 text-white font-bold min-h-[52px] px-6 rounded-xl transition text-base"
            >
              <Flame size={18} className="text-price-soft" />
              <span>أقوى عروض اليوم</span>
            </Link>
          </div>

          <div className="mt-10 pt-6 border-t border-white/15 grid grid-cols-3 gap-4 max-w-md">
            <div>
              <div className="text-xl sm:text-2xl font-bold text-white tabular-price flex items-center gap-1.5">
                <PackageCheck size={18} className="text-secondary hidden sm:inline" />
                {productCount ? `+${productCount}` : "—"}
              </div>
              <div className="text-xs text-white/70 font-medium mt-0.5">منتج أصلي متوفر</div>
            </div>
            <div>
              <div className="text-xl sm:text-2xl font-bold text-white tabular-price">
                {categories.length > 0 ? categories.length : "—"} أقسام
              </div>
              <div className="text-xs text-white/70 font-medium mt-0.5">لكل أنواع الموبايلات</div>
            </div>
            <div>
              <div className="text-xl sm:text-2xl font-bold text-white tabular-price flex items-center gap-1.5">
                <Truck size={18} className="text-secondary hidden sm:inline" />
                24-48
              </div>
              <div className="text-xs text-white/70 font-medium mt-0.5">ساعة توصيل في القاهرة والجيزة</div>
            </div>
          </div>

          <p className="mt-6 inline-flex items-center gap-2 text-xs font-bold text-white/70">
            <ShieldCheck size={15} className="text-secondary" />
            <span>متجر إكسسوارات الموبايل الأصلية في مصر</span>
          </p>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
