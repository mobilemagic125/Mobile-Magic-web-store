import { Sparkles, Trophy } from "lucide-react";
import HomeProductRow from "@/components/HomeProductRow";
import { useBestsellers, useNewArrivals } from "@/hooks/useCatalog";

const ROW_SIZE = 8;

/**
 * The two product rows above the collections.
 *
 * The bestseller row is ranked by what actually sold. A shop that has not sold
 * anything yet would otherwise show an empty shelf or a made-up ranking, so in
 * that case the database sends one pick per category and says so, and the row
 * is labelled as a shop pick instead of a bestseller.
 */
const HomeProductRows = () => {
  const { data: bestsellers, isLoading: bestsellersLoading } = useBestsellers(ROW_SIZE);
  const { data: newArrivals, isLoading: newArrivalsLoading } = useNewArrivals(ROW_SIZE);

  const bestsellerBasis = bestsellers?.basis ?? "picks";
  const rankedBySales = bestsellerBasis === "sales";

  return (
    <>
      <HomeProductRow
        eyebrow={rankedBySales ? "الأكثر مبيعاً" : "اختيار المتجر"}
        title={rankedBySales ? "الأكثر مبيعاً عند عملائنا" : "مختارات المتجر"}
        subtitle={
          rankedBySales
            ? "المنتجات اللي أكثر ناس اشترتها من المتجر"
            : "منتج مختار من كل قسم، لحد ما تبدأ مبيعات المتجر تترتب"
        }
        icon={Trophy}
        products={bestsellers?.items ?? []}
        isLoading={bestsellersLoading}
        to="/shop"
      />

      <HomeProductRow
        eyebrow="وصل حديثاً"
        title="أحدث اللي وصل المتجر"
        subtitle="آخر المنتجات اللي ضفناها على الرف"
        icon={Sparkles}
        products={newArrivals?.items ?? []}
        isLoading={newArrivalsLoading}
        to="/shop"
      />
    </>
  );
};

export default HomeProductRows;
