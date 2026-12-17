import { Link } from "react-router-dom";
import { ArrowLeft, Flame, PackageCheck, ShieldCheck, Truck } from "lucide-react";
import { useCategories, useProductCount } from "@/hooks/useCatalog";
import heroBgWebp from "@/assets/hero-bg.webp";
import heroBgMobileWebp from "@/assets/hero-bg-mobile.webp";
import heroBgTabletWebp from "@/assets/hero-bg-tablet.webp";
import heroPhoneComposed from "@/assets/hero-phone-composed.webp";
import logoLockupLight from "@/assets/logo-lockup-light.svg";

/**
 * Three ways to get the shop's name onto a 390px phone, side by side:
 *   1  the wide photo, crop shifted so the painted lockup is in frame
 *   2  a purpose-built portrait composition with the lockup in the image
 *   3  the vector lockup above the headline (phones and tablets only)
 * Desktop is the same in all three. `?hero=1|2|3` picks one while the shop
 * owner chooses; 3 is the default.
 */
type Variant = "1" | "2" | "3";

const variantFromUrl = (): Variant => {
  const value = new URLSearchParams(window.location.search).get("hero");
  return value === "1" || value === "2" || value === "3" ? value : "3";
};

const HeroSection = () => {
  const { data: categories = [] } = useCategories();
  const { data: productCount } = useProductCount();
  const variant = variantFromUrl();

  const phoneImage = {
    "1": heroBgWebp,           // the wide shot itself, positioned by object-position
    "2": heroPhoneComposed,    // portrait composition, lockup inside the image
    "3": heroBgMobileWebp,     // the narrow crop as it is today
  }[variant];

  const copyTop = {
    "1": "pt-[400px] sm:pt-16",           // room for the lockup that is in the photo
    "2": "pt-[118px] sm:pt-16",           // the composition holds the lockup above
    "3": "pt-8",
  }[variant];

  const sectionTop = variant === "2" ? "min-h-[760px] sm:min-h-0 " : "";

  return (
    <section className={`relative overflow-hidden surface-dark ${sectionTop}`}>
      <div className="absolute inset-0">
        <picture>
          <source media="(max-width: 639px)" srcSet={phoneImage} type="image/webp" />
          <source media="(max-width: 1023px)" srcSet={heroBgTabletWebp} type="image/webp" />
          <img
            src={heroBgWebp}
            alt="إكسسوارات الموبايل الأصلية من Mobile Magic - سماعات وشواحن لاسلكية"
            width={1920}
            height={1071}
            loading="eager"
            fetchPriority="high"
            decoding="async"
            className={`w-full h-full object-cover ${
              variant === "1" ? "object-[33%_top] sm:object-center" : "object-left sm:object-center"
            }`}
          />
        </picture>
        {/* A light wash over the whole photo, then a real scrim under the type:
            the headline keeps a floor on a phone as well as on a wide screen. */}
        {variant === "2" && (
          <div className="absolute inset-0 sm:hidden bg-gradient-to-b from-[#081226]/10 via-[#081226]/40 to-[#081226]/68" />
        )}
        <div
          className={`absolute inset-0 bg-gradient-to-l from-[#081226]/80 via-[#0b1830]/40 to-[#0a1526]/10 ${
            variant === "2" ? "hidden sm:block" : ""
          }`}
        />
        <div
          className={`absolute inset-y-0 right-0 w-full sm:w-[58%] lg:w-[46%] bg-gradient-to-l from-[#081226] via-[#081226]/82 to-transparent ${
            variant === "2" ? "hidden sm:block" : ""
          }`}
        />
        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#081226]/90 to-transparent" />
      </div>

      <div className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 ${copyTop} pb-12 sm:py-16 lg:py-20`}>
        <div className="max-w-xl">
          {variant === "3" && (
            <img
              src={logoLockupLight}
              alt="Mobile Magic"
              width={150}
              height={41}
              className="h-10 w-auto mb-4 lg:hidden"
            />
          )}

          <h1 className="text-3xl sm:text-4xl md:text-[42px] font-bold text-white leading-[1.5] tracking-tight mb-4">
            كل اللي موبايلك{" "}
            <span className="block gradient-text">محتاجه في مكان واحد</span>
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
