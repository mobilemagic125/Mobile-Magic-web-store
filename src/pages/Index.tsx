import HeroSection from "@/components/HeroSection";
import TrustBanner from "@/components/TrustBanner";
import Categories from "@/components/Categories";
import HomeProductRows from "@/components/HomeProductRows";
import FlashSale from "@/components/FlashSale";
import FeaturedCollections from "@/components/FeaturedCollections";
import SEO from "@/components/SEO";
import { STORE_CONFIG, getSiteUrl } from "@/lib/catalog";

const buildHomeStructuredData = () => {
  const siteUrl = getSiteUrl();
  return [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: STORE_CONFIG.brandName,
      ...(siteUrl ? { url: siteUrl } : {}),
      sameAs: [
        STORE_CONFIG.social.facebook,
        STORE_CONFIG.social.instagram,
        STORE_CONFIG.social.tiktok,
      ],
    },
    ...(siteUrl
      ? [
          {
            "@context": "https://schema.org",
            "@type": "WebSite",
            name: `${STORE_CONFIG.brandName} | ${STORE_CONFIG.tagline}`,
            url: siteUrl,
            potentialAction: {
              "@type": "SearchAction",
              target: `${siteUrl}/shop?q={search_term_string}`,
              "query-input": "required name=search_term_string",
            },
          },
        ]
      : []),
  ];
};

const Index = () => {
  const homeStructuredData = buildHomeStructuredData();
  return (
    <div>
      <SEO
        title="Mobile Magic | كل اللي موبايلك محتاجه - إكسسوارات موبايلات أصلية في مصر"
        description="متجر Mobile Magic في مصر لإكسسوارات الموبايل الأصلية: جرابات MagSafe، باور بانك، شواحن سريعة GaN، سماعات، كابلات واسكرينات 9H مع شحن سريع والدفع عند الاستلام."
        canonicalPath="/"
        structuredData={homeStructuredData}
      />
      <HeroSection />
      <TrustBanner />
      <Categories />
      <FlashSale />
      <HomeProductRows />
      <FeaturedCollections />
    </div>
  );
};

export default Index;
