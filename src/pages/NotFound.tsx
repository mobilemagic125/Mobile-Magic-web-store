import { Link, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { ArrowLeft, Home, Store } from "lucide-react";
import { useCategories } from "@/hooks/useCatalog";
import SEO from "@/components/SEO";

const NotFound = () => {
  const location = useLocation();
  const { data: categories = [] } = useCategories();

  useEffect(() => {
    console.warn("404: Non-existent route visited:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="max-w-2xl mx-auto px-4 py-20 text-center">
      <SEO
        title="الصفحة غير موجودة | Mobile Magic"
        description="الصفحة التي تبحث عنها غير موجودة في Mobile Magic."
      />
      <div className="inline-flex items-center justify-center px-4 py-1.5 rounded-full bg-primary/10 text-primary text-sm font-extrabold mb-4 tabular-price">
        خطأ 404
      </div>
      <h1 className="text-3xl sm:text-4xl font-black text-foreground mb-3">
        عذراً، الصفحة غير موجودة
      </h1>
      <p className="text-muted-foreground text-sm sm:text-base max-w-md mx-auto mb-8 leading-relaxed">
        يبدو أن الرابط الذي حاولت الوصول إليه غير متاح أو تم نقله. يمكنك العودة للرئيسية أو تصفح أقسام المتجر مباشرة.
      </p>

      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-10">
        <Link
          to="/"
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-7 rounded-xl bg-primary hover:bg-primary-dark text-primary-foreground font-bold shadow-float transition"
        >
          <Home size={18} />
          <span>العودة للرئيسية</span>
        </Link>
        <Link
          to="/shop"
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-7 rounded-xl border border-border bg-card hover:border-primary font-bold text-foreground transition"
        >
          <Store size={18} />
          <span>تصفح المتجر</span>
          <ArrowLeft size={16} />
        </Link>
      </div>

      <div className="flex flex-wrap justify-center gap-2">
        {categories.slice(0, 6).map((cat) => (
          <Link
            key={cat.id}
            to={`/shop?category=${cat.id}`}
            className="px-3.5 py-2 rounded-xl bg-card border border-border hover:border-primary hover:text-primary text-xs font-bold transition"
          >
            {cat.name}
          </Link>
        ))}
      </div>
    </div>
  );
};

export default NotFound;
