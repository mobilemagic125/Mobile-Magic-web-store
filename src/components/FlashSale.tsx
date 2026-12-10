import { Link } from "react-router-dom";
import { Flame, ArrowLeft } from "lucide-react";
import { useTopDeals } from "@/hooks/useCatalog";
import ProductCard from "@/components/ProductCard";

const FlashSale = () => {
  const { data: deals = [], isLoading } = useTopDeals(12);
  // The featured section reuses the same query and shows the next deals.
  const topDeals = deals.slice(0, 4);

  if (!isLoading && topDeals.length === 0) return null;

  return (
    <section className="py-12 bg-card border-y border-border/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-destructive bg-destructive/10 px-3 py-1 rounded-full mb-2">
              <Flame size={14} />
              <span>خصومات على منتجات مختارة</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-foreground">
              أقوى عروض اليوم
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              أعلى نسب توفير حالياً في المتجر
            </p>
          </div>

          <Link
            to="/shop?deals=true"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-destructive/10 hover:bg-destructive text-destructive hover:text-white font-bold text-sm transition self-start sm:self-auto"
          >
            <span>تصفح كل العروض</span>
            <ArrowLeft size={16} />
          </Link>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="h-72 rounded-2xl bg-muted/60 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
            {topDeals.map((product) => (
              <ProductCard key={product.sku} product={product} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default FlashSale;
