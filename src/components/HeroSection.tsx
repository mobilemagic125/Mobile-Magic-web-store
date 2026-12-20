import { Link } from "react-router-dom";
import { ArrowLeft, Flame } from "lucide-react";
import { useCategories, useProductCount } from "@/hooks/useCatalog";
import heroScene from "@/assets/hero-scene.webp";
import heroSceneMobile from "@/assets/hero-scene-mobile.webp";
import logoShield from "@/assets/logo-shield.webp";
import { countedNoun, SECTION_FORMS } from "@/lib/arabic";

/**
 * The hero is a light page with the scene running off the left edge.
 *
 * The photo carries no wordmark: the only logo on the page is the real asset in
 * the header, so it stays sharp at any size and never appears twice.
 *
 * The scene's dissolve is baked into the asset's own alpha channel rather than
 * applied as a CSS mask, because the shape of that dissolve is the whole
 * design: it hugs the products, running out early across the empty studio wall
 * above them and travelling further right through them, so the objects are what
 * fades into the paper. A straight mask cuts the background instead, which
 * reads as the edge of a panel no matter how soft it is.
 */
const HeroSection = () => {
  const { data: categories = [] } = useCategories();
  const { data: productCount } = useProductCount();

  return (
    <section className="relative overflow-hidden bg-white border-b border-border">
      {/* Wide: the scene bleeds off the left edge and fades into the paper. */}
      <div className="pointer-events-none absolute inset-y-0 left-0 hidden w-[74%] lg:block">
        <img
          src={heroScene}
          alt="سماعات وشواحن وإكسسوارات أصلية من Mobile Magic"
          width={1254}
          height={1254}
          loading="eager"
          fetchPriority="high"
          decoding="async"
          className="h-full w-full object-cover object-left"
        />
      </div>

      {/* Phone and tablet: the same scene as a band above the copy. This is a
          separate crop framed for a wide band, so a phone pulls 19KB instead of
          the 63KB the full square needs. */}
      <div className="relative h-[230px] sm:h-[320px] lg:hidden">
        <img
          src={heroSceneMobile}
          alt="سماعات وشواحن وإكسسوارات أصلية من Mobile Magic"
          width={1400}
          height={824}
          loading="eager"
          fetchPriority="high"
          decoding="async"
          className="photo-fade-bottom h-full w-full object-cover object-center"
        />
      </div>

      {/* The light the copy sits in is part of the scene rather than a panel on
          top of it: a feathered pool that never reaches an edge, so the last
          product stays visible behind the copy and the two share a surface. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 hidden w-[64%] lg:block"
        style={{
          background:
            "radial-gradient(ellipse 62% 88% at 74% 50%, rgba(255,255,255,1) 0%, rgba(255,255,255,1) 46%, rgba(255,255,255,0.94) 62%, rgba(255,255,255,0.74) 76%, rgba(255,255,255,0.4) 88%, rgba(255,255,255,0) 100%)",
        }}
      />

      <div className="relative z-10 mx-auto max-w-7xl px-4 pb-12 pt-7 sm:px-6 sm:pt-9 lg:min-h-[620px] lg:px-8 lg:py-0">
        <div className="lg:flex lg:min-h-[620px] lg:items-center">
          <div className="lg:w-[46%] lg:py-16">
            {/* The header already says the name, so the hero carries the mark
                only: cropped from the 2160px lockup and placed at 64px, a 16x
                downsample that cannot upscale. On a phone the header logo sits
                100px above the same edge, so the mark would just repeat. */}
            <img
              src={logoShield}
              alt=""
              aria-hidden="true"
              width={58}
              height={64}
              className="mb-6 hidden h-16 w-auto lg:block"
            />

            <p className="text-[11px] font-bold tracking-[0.14em] text-muted-foreground">
              إكسسوارات أصلية · القاهرة
            </p>

            <h1 className="mt-4 font-display text-[27px] font-extrabold leading-[1.24] tracking-tight text-foreground sm:text-[34px] lg:text-[38px] xl:text-[46px]">
              كل اللي موبايلك
              <span className="block text-primary">محتاجه في مكان واحد</span>
            </h1>

            <p className="mt-5 max-w-[44ch] text-[15px] leading-[1.9] text-muted-foreground">
              جرابات MagSafe، باور بانك وشواحن سريعة GaN، سماعات أصلية، واسكرينات 9H بأفضل سعر في مصر مع ضمان
              استبدال واسترجاع والدفع عند الاستلام.
            </p>

            <div className="mt-8 flex flex-col items-stretch gap-5 sm:flex-row sm:items-center sm:gap-7">
              <Link
                to="/shop"
                className="inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-lg bg-primary px-7 text-[15px] font-bold text-white shadow-float transition hover:-translate-y-0.5 hover:bg-primary-dark"
              >
                <span>تسوق جميع المنتجات</span>
                <ArrowLeft size={18} />
              </Link>

              <Link
                to="/shop?deals=true"
                className="inline-flex items-center justify-center gap-2 text-[13px] font-bold text-foreground transition hover:text-primary"
              >
                <Flame size={16} className="text-primary" />
                <span>أقوى عروض اليوم</span>
              </Link>
            </div>

            {/* What the dark hero said with glow, this says with a hairline grid. */}
            <dl className="mt-10 grid grid-cols-2 border-t border-border sm:grid-cols-4">
              <div className="border-e border-border pe-4 pt-4">
                <dt className="text-[11px] font-medium text-muted-foreground">التوصيل</dt>
                <dd className="tabular-price mt-1 text-[17px] font-bold text-foreground">24-48 ساعة</dd>
              </div>
              <div className="border-e-0 pe-0 pt-4 sm:border-e sm:pe-4">
                <dt className="text-[11px] font-medium text-muted-foreground">الأقسام</dt>
                <dd className="tabular-price mt-1 text-[17px] font-bold text-foreground">
                  {categories.length > 0 ? countedNoun(categories.length, SECTION_FORMS) : "—"}
                </dd>
              </div>
              <div className="border-e border-border pe-4 pt-4">
                <dt className="text-[11px] font-medium text-muted-foreground">المنتجات</dt>
                <dd className="tabular-price mt-1 text-[17px] font-bold text-foreground">
                  {productCount ? `+${productCount}` : "—"}
                </dd>
              </div>
              <div className="pe-0 pt-4">
                <dt className="text-[11px] font-medium text-muted-foreground">الدفع</dt>
                <dd className="mt-1 text-[17px] font-bold text-foreground">عند الاستلام</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
