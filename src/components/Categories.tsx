import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useCategories, useCategoryCounts } from "@/hooks/useCatalog";

const Categories = () => {
  const { data: categories = [], isLoading } = useCategories();
  const slugs = categories.map((category) => category.id);
  const { data: counts } = useCategoryCounts(slugs);

  return (
    <section className="py-12 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="flex items-end justify-between gap-4 mb-7">
        <div>
          <span className="text-xs font-bold text-primary uppercase tracking-wider">
            الأقسام الرئيسية
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold text-foreground mt-1">
            تسوق حسب الفئة
          </h2>
        </div>
        <Link
          to="/shop"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-primary hover:text-primary-dark transition flex-shrink-0"
        >
          <span>كل المنتجات</span>
          <ArrowLeft size={16} />
        </Link>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-9 gap-3 sm:gap-4">
          {Array.from({ length: 9 }).map((_, index) => (
            <div key={index} className="h-32 rounded-2xl bg-muted/60 animate-pulse" />
          ))}
        </div>
      ) : categories.length === 0 ? null : (
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-9 gap-3 sm:gap-4">
          {categories.map((cat) => {
            const count = counts?.[cat.id];
            return (
              <Link
                key={cat.id}
                to={`/shop?category=${encodeURIComponent(cat.id)}`}
                className={`group bg-gradient-to-br ${cat.tint} bg-card border rounded-2xl p-3 flex flex-col items-center text-center shadow-soft hover:shadow-card-hover hover:-translate-y-0.5 transition-all duration-300`}
              >
                <div className="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-xl bg-white border border-border/60 p-2 mb-2.5 flex items-center justify-center overflow-hidden group-hover:border-primary/30 transition">
                  <picture className="contents">
                    <source type="image/webp" srcSet={cat.webp} />
                    <img
                      src={cat.image}
                      alt={cat.name}
                      width={72}
                      height={72}
                      decoding="async"
                      loading="lazy"
                      className="w-full h-full object-contain group-hover:scale-110 transition-transform duration-300"
                    />
                  </picture>
                </div>
                <span className="text-xs sm:text-sm font-bold text-foreground group-hover:text-primary transition leading-tight">
                  {cat.name}
                </span>
                {typeof count === "number" && (
                  <span className="text-[11px] text-muted-foreground mt-0.5 tabular-price">
                    {count} منتج
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
};

export default Categories;
