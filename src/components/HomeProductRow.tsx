import { Link } from "react-router-dom";
import { ArrowLeft, type LucideIcon } from "lucide-react";
import ProductCard from "@/components/ProductCard";
import type { Product } from "@/types/catalog";

interface HomeProductRowProps {
  title: string;
  subtitle: string;
  /** Small label above the title. */
  eyebrow: string;
  icon: LucideIcon;
  products: Product[];
  isLoading: boolean;
  /** Where "عرض الكل" goes. */
  to: string;
  /** Shown while the row is empty and still loading. */
  skeletonCount?: number;
}

/**
 * One row of products on the home page. The section disappears when there is
 * nothing to show, so the page never carries an empty shelf.
 */
const HomeProductRow = ({
  title,
  subtitle,
  eyebrow,
  icon: Icon,
  products,
  isLoading,
  to,
  skeletonCount = 8,
}: HomeProductRowProps) => {
  if (!isLoading && products.length === 0) return null;

  return (
    <section className="py-10 sm:py-12 border-t border-border/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6 sm:mb-7">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-primary uppercase tracking-wider">
              <Icon size={14} />
              {eyebrow}
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-foreground mt-1">{title}</h2>
            <p className="text-sm text-muted-foreground mt-1">{subtitle}</p>
          </div>

          <Link
            to={to}
            className="inline-flex items-center gap-1.5 text-sm font-bold text-primary hover:text-primary-dark transition self-start sm:self-auto flex-shrink-0"
          >
            <span>عرض الكل</span>
            <ArrowLeft size={16} />
          </Link>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
            {Array.from({ length: skeletonCount }).map((_, index) => (
              <div key={index} className="h-72 rounded-2xl bg-muted/60 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
            {products.map((product) => (
              <ProductCard key={product.sku} product={product} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default HomeProductRow;
