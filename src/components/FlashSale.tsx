import { Link } from "react-router-dom";
import { Flame, ArrowLeft } from "lucide-react";
import { products } from "@/data/products";
import { getTopDeals } from "@/lib/catalog";
import ProductCard from "@/components/ProductCard";

const topDeals = getTopDeals(4);
const maxDiscount = Math.max(...products.map((p) => p.discount));

const FlashSale = () => {
  return (
    <section className="py-12 bg-card border-y border-border/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-destructive bg-destructive/10 px-3 py-1 rounded-full mb-2">
              <Flame size={14} />
              <span>خصومات حقيقية تصل حتى {maxDiscount}%</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-foreground">
              أقوى عروض اليوم
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              منتجات أصلية بأعلى نسبة توفير حالياً في المتجر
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

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
          {topDeals.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </div>
    </section>
  );
};

export default FlashSale;
