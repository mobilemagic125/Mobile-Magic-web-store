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
 * The scene is shot on the page's own white, so there is nothing to blend: no
 * mask, no fade, no overlay. The image simply bleeds off the left edge and the
 * copy sits on the same white beside it. Anything the image needs to do at its
 * right side has to happen inside the image itself.
 *
 * The generated frame carries a strip of empty white to the left of the group,
 * which is cropped off the asset: the group then starts at the page edge and
 * the block only has to be 76% wide for the group to clear the copy column
 * with room to spare.
 *
 * Above 1280 the copy column stops moving right (the page container is capped
 * at 80rem) while the viewport keeps growing, so a fixed image would leave a
 * widening white gap between the group and the copy. The block width and the
 * hero's height are therefore tied to the viewport: the block is 79.4vw wide
 * and the hero is 47.9vw tall, which keeps the group ending 90px left of the
 * copy at every width while the group scales with the page.
 */
const HeroSection = () => {
  const { data: categories = [] } = useCategories();
  const { data: productCount } = useProductCount();

  return (
    <section className="relative overflow-hidden bg-white border-b border-border">
      {/* The scene is shot on the page's own white, so it fills the hero
          rather than sitting in a panel: its background is the surface the copy
          is on. No mask, no fade, nothing to blend. */}
      <div className="pointer-events-none absolute inset-y-0 left-0 hidden w-[76%] lg:block xl:w-[calc(79.4vw_-_65px)]">
        <img
          src={heroScene}
          alt="سماعات وشواحن وإكسسوارات أصلية من Mobile Magic"
          width={1775}
          height={1071}
          loading="eager"
          fetchPriority="high"
          decoding="async"
          className="h-full w-full object-contain object-left"
        />
      </div>

      {/* Phone: the same scene as a band above the copy. This is a separate
          crop framed for a phone band, so a phone pulls 19KB instead of the 63KB
          the full frame needs. */}
      <div className="relative h-[300px] sm:hidden">
        <img
          src={heroSceneMobile}
          alt="سماعات وشواحن وإكسسوارات أصلية من Mobile Magic"
          width={1000}
          height={856}
          loading="eager"
          fetchPriority="high"
          decoding="async"
          className="h-full w-full object-contain object-center"
        />
      </div>

      {/* Tablet: the band is far wider than the phone crop, which would leave a
          wide white margin either side of a small group. The full frame covers
          the band instead, so the group fills it and only the empty white above
          and below the group is cropped. */}
      <div className="relative hidden sm:block sm:h-[min(70vw,600px)] lg:hidden">
        <img
          src={heroScene}
          alt="سماعات وشواحن وإكسسوارات أصلية من Mobile Magic"
          width={1775}
          height={1071}
          loading="eager"
          fetchPriority="high"
          decoding="async"
          className="h-full w-full object-cover object-left"
        />
      </div>

      <div className="relative z-10 mx-auto max-w-7xl px-4 pb-12 pt-7 sm:px-6 sm:pt-9 lg:min-h-[640px] xl:min-h-[max(800px,calc(47.9vw_-_39px))] lg:px-8 lg:py-0">
        <div className="lg:flex lg:min-h-[640px] xl:min-h-[max(800px,calc(47.9vw_-_39px))] lg:items-center">
          <div className="lg:w-[46%] lg:py-16">
            {/* The header already says the name, so the hero carries the mark
                only: cropped from the 2160px lockup and placed at 96px, still a
                downsample of the 327x360 asset so it cannot soften. On a phone
                the header logo sits 100px above the same edge, so the mark
                would just repeat. */}
            <img
              src={logoShield}
              alt=""
              aria-hidden="true"
              width={87}
              height={96}
              className="mb-7 hidden h-24 w-auto lg:block"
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
