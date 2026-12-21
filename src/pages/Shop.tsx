import { useMemo, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import {
  Search,
  SlidersHorizontal,
  X,
  Flame,
  Heart,
  RotateCcw,
  ArrowUpDown,
  Loader2,
  Smartphone,
} from "lucide-react";
import { useWishlist } from "@/contexts/WishlistContext";
import { categoryName, SORT_OPTIONS } from "@/lib/catalog";
import {
  useBrandFacets,
  useCategories,
  useCategoryCounts,
  useCompatibilityFacets,
  useProducts,
} from "@/hooks/useCatalog";
import { buildPhoneModelIndex } from "@/lib/phone-models";
import { emptyResultsCopy } from "@/lib/search";
import PhoneModelPicker from "@/components/PhoneModelPicker";
import type { ProductQuery, ProductSort } from "@/types/catalog";
import ProductCard from "@/components/ProductCard";
import SEO from "@/components/SEO";
import NotFound from "@/pages/NotFound";
import { CatalogErrorPanel, ProductGridSkeleton } from "@/components/CatalogStates";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";

const PAGE_SIZE = 24;

const PRICE_PRESETS = [
  { label: "أقل من 150 ج.م", min: null, max: 150 },
  { label: "150 - 400 ج.م", min: 150, max: 400 },
  { label: "400 - 800 ج.م", min: 400, max: 800 },
  { label: "أكثر من 800 ج.م", min: 800, max: null },
];

const SORT_VALUES = new Set<string>(SORT_OPTIONS.map((option) => option.value));

const Shop = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { wishlistIds } = useWishlist();
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const { data: categories = [] } = useCategories();
  const categorySlugs = useMemo(() => categories.map((category) => category.id), [categories]);
  const { data: categoryCounts } = useCategoryCounts(categorySlugs);
  const { data: brandFacets } = useBrandFacets();
  const { data: compatibilityValues = [] } = useCompatibilityFacets();
  const phoneModels = useMemo(() => buildPhoneModelIndex(compatibilityValues), [compatibilityValues]);

  // A category has two addresses: the real path the sitemap and the canonical
  // use, and the older query link the header still sends. Both open the same
  // list, and the path wins when both are present.
  const { slug: categoryFromPath } = useParams();
  const activeCategory = categoryFromPath || searchParams.get("category") || "all";
  const searchQuery = searchParams.get("q") || "";
  const dealsOnly =
    searchParams.get("deals") === "true" || searchParams.get("flash") === "true";
  const wishlistOnly = searchParams.get("wishlist") === "true";
  const modelParam = searchParams.get("model");
  const sortParam = searchParams.get("sort") ?? "featured";
  const sortBy: ProductSort = SORT_VALUES.has(sortParam) ? (sortParam as ProductSort) : "featured";

  const minPriceParam = searchParams.get("minPrice");
  const maxPriceParam = searchParams.get("maxPrice");
  const minPrice = minPriceParam !== null && minPriceParam !== "" ? Number(minPriceParam) : null;
  const maxPrice = maxPriceParam !== null && maxPriceParam !== "" ? Number(maxPriceParam) : null;

  const updateParams = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(updates)) {
      if (value === null || value === "" || value === "all" || value === "false") {
        next.delete(key);
      } else {
        next.set(key, value);
      }
    }
    if ("deals" in updates) {
      next.delete("flash");
    }
    setSearchParams(next, { replace: true });
  };

  // What the empty screen says depends on what the customer did: a search that
  // found nothing is his word to fix, not a filter he never opened.
  const emptyCopy = emptyResultsCopy({
    query: searchQuery,
    hasFilters: Boolean(
      (activeCategory && activeCategory !== "all") ||
        dealsOnly ||
        wishlistOnly ||
        modelParam ||
        sortParam !== "featured" ||
        minPriceParam ||
        maxPriceParam,
    ),
  });

  const resetAllFilters = () => {
    setSearchParams(new URLSearchParams(), { replace: true });
  };

  const query: ProductQuery = useMemo(
    () => ({
      category: activeCategory === "all" ? null : activeCategory,
      search: searchQuery,
      model: modelParam,
      dealsOnly,
      minPrice,
      maxPrice,
      skus: wishlistOnly ? wishlistIds : undefined,
      sort: sortBy,
      page: 0,
      pageSize: PAGE_SIZE,
    }),
    [activeCategory, searchQuery, modelParam, dealsOnly, minPrice, maxPrice, wishlistOnly, wishlistIds, sortBy],
  );

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useProducts(query);

  const products = useMemo(
    () => data?.pages.flatMap((page) => page.items) ?? [],
    [data],
  );
  const total = data?.pages[0]?.total ?? null;

  // The per-category numbers are the whole shop's totals, so they only make
  // sense when nothing but the category is narrowing the page. With a price or
  // search filter on, they are hidden instead of disagreeing with the result.
  const showCategoryCounts =
    !dealsOnly &&
    !wishlistOnly &&
    minPrice === null &&
    maxPrice === null &&
    !searchQuery.trim();
  const allProductsCount = categoryCounts
    ? Object.values(categoryCounts).reduce((sum, n) => sum + (n ?? 0), 0)
    : null;

  const activeFilterCount =
    (activeCategory !== "all" ? 1 : 0) +
    (dealsOnly ? 1 : 0) +
    (wishlistOnly ? 1 : 0) +
    (minPrice !== null || maxPrice !== null ? 1 : 0) +
    (modelParam ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0);

  const pageHeading = searchQuery.trim()
    ? `نتائج البحث عن "${searchQuery.trim()}"`
    : wishlistOnly
      ? "قائمة المفضلة"
      : dealsOnly
        ? "عروض وخصومات اليوم"
        : activeCategory !== "all"
          ? categoryName(categories, activeCategory)
          : "جميع المنتجات";

  const seoTitle = `${pageHeading} | Mobile Magic`;
  const categoryTotal =
    activeCategory !== "all" && categoryCounts
      ? (categoryCounts as Record<string, number>)[activeCategory]
      : undefined;
  const seoDescription =
    activeCategory !== "all" && typeof categoryTotal === "number"
      ? `${categoryTotal} منتج من ${pageHeading} في متجر Mobile Magic مصر، بأسعار مناسبة مع شحن لكل المحافظات والدفع عند الاستلام.`
      : `تصفح منتجات إكسسوارات الموبايل الأصلية في Mobile Magic مصر بأفضل الأسعار مع شحن سريع والدفع عند الاستلام.`;
  // A category page is its own page; everything else on the shop is a view of
  // the catalogue and points its canonical at /shop.
  const seoCanonical =
    activeCategory !== "all" && !searchQuery && !dealsOnly && !wishlistOnly
      ? `/category/${encodeURIComponent(activeCategory)}`
      : "/shop";

  const renderFilterControls = () => (
    <div className="space-y-6">
      {/* Quick Toggles */}
      <div className="space-y-2">
        <button
          type="button"
          onClick={() => updateParams({ deals: dealsOnly ? null : "true" })}
          className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-sm font-bold transition ${
            dealsOnly
              ? "bg-destructive/10 border-destructive text-destructive"
              : "bg-background border-border text-foreground hover:border-primary/40"
          }`}
        >
          <span className="flex items-center gap-2">
            <Flame size={16} />
            عروض اليوم (لها سعر قبل الخصم)
          </span>
          <span className="text-xs">{dealsOnly ? "مفعّل" : ""}</span>
        </button>

        <button
          type="button"
          onClick={() => updateParams({ wishlist: wishlistOnly ? null : "true" })}
          className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-sm font-bold transition ${
            wishlistOnly
              ? "bg-primary/10 border-primary text-primary"
              : "bg-background border-border text-foreground hover:border-primary/40"
          }`}
        >
          <span className="flex items-center gap-2">
            <Heart size={16} />
            المفضلة فقط ({wishlistIds.length})
          </span>
          <span className="text-xs">{wishlistOnly ? "مفعّل" : ""}</span>
        </button>
      </div>

      {/* Phone model */}
      {phoneModels.models.length > 0 && (
        <div className="border-t border-border pt-5">
          <PhoneModelPicker
            index={phoneModels}
            selected={modelParam}
            onChange={(value) => updateParams({ model: value })}
          />
        </div>
      )}

      {/* Category Filter */}
      <div className="border-t border-border pt-5">
        <h3 className="font-bold text-sm text-foreground mb-3">القسم</h3>
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => updateParams({ category: null })}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition ${
              activeCategory === "all"
                ? "bg-primary text-primary-foreground font-bold"
                : "text-muted-foreground hover:bg-muted hover:text-foreground font-medium"
            }`}
          >
            <span>كل المنتجات</span>
            <span className="text-xs opacity-80 tabular-price">
              {showCategoryCounts && allProductsCount !== null ? allProductsCount : ""}
            </span>
          </button>
          {categories.map((cat) => {
            const active = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => updateParams({ category: cat.id })}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition ${
                  active
                    ? "bg-primary text-primary-foreground font-bold"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground font-medium"
                }`}
              >
                <span>{cat.name}</span>
                <span className="text-xs opacity-80 tabular-price">
                  {showCategoryCounts && categoryCounts ? (categoryCounts[cat.id] ?? 0) : ""}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Price Range */}
      <div className="border-t border-border pt-5">
        <h3 className="font-bold text-sm text-foreground mb-3">السعر (ج.م)</h3>
        <div className="flex flex-wrap gap-1.5 mb-3">
          {PRICE_PRESETS.map((preset) => {
            const active = minPrice === preset.min && maxPrice === preset.max;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() =>
                  updateParams({
                    minPrice: active ? null : preset.min !== null ? String(preset.min) : null,
                    maxPrice: active ? null : preset.max !== null ? String(preset.max) : null,
                  })
                }
                className={`text-xs font-bold px-2.5 py-1.5 rounded-lg border transition ${
                  active
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background border-border text-muted-foreground hover:border-primary/40 hover:text-foreground"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min={0}
            placeholder="من"
            value={minPriceParam ?? ""}
            onChange={(e) => updateParams({ minPrice: e.target.value || null })}
            aria-label="الحد الأدنى للسعر"
            className="w-full h-10 rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary tabular-price"
          />
          <input
            type="number"
            min={0}
            placeholder="إلى"
            value={maxPriceParam ?? ""}
            onChange={(e) => updateParams({ maxPrice: e.target.value || null })}
            aria-label="الحد الأقصى للسعر"
            className="w-full h-10 rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary tabular-price"
          />
        </div>
      </div>

      {/* All Brands */}
      {brandFacets && brandFacets.length > 0 && (
        <div className="border-t border-border pt-5">
          <h3 className="font-bold text-sm text-foreground mb-3">
            الماركة ({brandFacets.length})
          </h3>
          <div className="space-y-1.5 max-h-60 overflow-y-auto pl-1">
            {brandFacets.map((brand) => (
              <button
                key={brand.name}
                type="button"
                onClick={() => updateParams({ q: brand.name })}
                className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-muted text-sm transition text-right"
              >
                <span className="text-muted-foreground truncate">{brand.name}</span>
                <span className="text-xs text-muted-foreground tabular-price">{brand.count}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {activeFilterCount > 0 && (
        <button
          type="button"
          onClick={resetAllFilters}
          className="w-full min-h-[42px] rounded-xl bg-muted hover:bg-destructive/10 hover:text-destructive text-foreground font-bold text-sm flex items-center justify-center gap-2 transition"
        >
          <RotateCcw size={15} />
          <span>إعادة تعيين الفلاتر</span>
        </button>
      )}
    </div>
  );

  // A category address that names nothing is a missing page, not an empty
  // shelf: the build answers it with a 404, and the app agrees once it knows
  // which categories exist.
  const categoryUnknown =
    Boolean(categoryFromPath) && categories.length > 0 && !categories.some((c) => c.id === categoryFromPath);
  if (categoryUnknown) return <NotFound />;

  return (
    <div className="pb-12">
      <SEO title={seoTitle} description={seoDescription} canonicalPath={seoCanonical} />

      {/* Clean Shop Header Banner */}
      <div className="surface-dark text-white border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="text-xs font-bold text-secondary uppercase tracking-wider">
                كتالوج Mobile Magic
              </span>
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-white mt-1">
                {pageHeading}
              </h1>
              <p className="text-white/70 text-sm mt-1.5">
                {isLoading ? (
                  "جاري تحميل المنتجات..."
                ) : (
                  <>
                    عرض{" "}
                    <span className="font-bold text-white tabular-price">{products.length}</span>{" "}
                    {typeof total === "number" ? (
                      <>
                        من أصل{" "}
                        <span className="font-bold text-white tabular-price">{total}</span> منتج
                      </>
                    ) : (
                      "منتج"
                    )}
                  </>
                )}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7">
        <div className="flex flex-col lg:flex-row gap-7">
          {/* Desktop Sidebar */}
          <aside className="hidden lg:block w-72 flex-shrink-0">
            <div className="bg-card p-5 rounded-2xl border border-border shadow-soft sticky top-36">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-bold text-base flex items-center gap-2 text-foreground">
                  <SlidersHorizontal size={17} className="text-primary" />
                  <span>فلترة المنتجات</span>
                </h2>
                {activeFilterCount > 0 && (
                  <span className="text-xs font-bold bg-primary/10 text-primary px-2 py-0.5 rounded-full tabular-price">
                    {activeFilterCount}
                  </span>
                )}
              </div>
              {renderFilterControls()}
            </div>
          </aside>

          {/* Main Catalog Area */}
          <div className="flex-1 min-w-0">
            {/* Toolbar: Search + Sort + Mobile Filter Button */}
            <div className="bg-card border border-border rounded-2xl p-3 sm:p-4 shadow-soft mb-5 space-y-3">
              <div className="flex flex-col sm:flex-row gap-3">
                {/* Search Input */}
                <div className="relative flex-1">
                  <Search
                    size={18}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
                  />
                  <input
                    type="search"
                    placeholder="ابحث بالاسم، الماركة، أو موديل الموبايل (مثل iPhone, Samsung, LITO)..."
                    value={searchQuery}
                    onChange={(e) => updateParams({ q: e.target.value || null })}
                    aria-label="ابحث في المنتجات"
                    className="w-full h-11 rounded-xl border border-border bg-background pr-10 pl-9 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => updateParams({ q: null })}
                      aria-label="مسح كلمة البحث"
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>

                {/* Sort Dropdown & Mobile Filter Trigger */}
                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => setMobileFiltersOpen(true)}
                    className="lg:hidden flex-1 sm:flex-none h-11 px-4 rounded-xl border border-border bg-background hover:border-primary font-bold text-sm flex items-center justify-center gap-2 transition"
                  >
                    <SlidersHorizontal size={16} className="text-primary" />
                    <span>الفلاتر</span>
                    {activeFilterCount > 0 && (
                      <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-primary text-primary-foreground text-[11px] font-bold flex items-center justify-center tabular-price">
                        {activeFilterCount}
                      </span>
                    )}
                  </button>

                  <div className="relative flex-1 sm:flex-none sm:w-56">
                    <ArrowUpDown
                      size={15}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
                    />
                    <select
                      value={sortBy}
                      onChange={(e) =>
                        updateParams({
                          sort: e.target.value === "featured" ? null : e.target.value,
                        })
                      }
                      aria-label="ترتيب المنتجات"
                      className="w-full h-11 rounded-xl border border-border bg-background pr-9 pl-3 text-sm font-bold text-foreground outline-none focus:border-primary cursor-pointer"
                    >
                      {SORT_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* The model picker gets its own row: inside the sort row it was
                  squeezed out of the card and clipped at the viewport edge. */}
              {phoneModels.models.length > 0 && (
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(true)}
                  className="lg:hidden w-full h-11 px-3.5 rounded-xl border border-primary/30 bg-primary/5 text-sm font-bold text-primary flex items-center justify-between gap-2 transition hover:bg-primary/10"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Smartphone size={16} className="shrink-0" />
                    <span className="truncate">
                      {modelParam ? `متوافق مع: ${modelParam}` : "موبايلك إيه؟ اختار موديلك"}
                    </span>
                  </span>
                  <span className="text-[11px] font-medium text-primary/70 shrink-0">
                    {modelParam ? "تغيير" : "ينفع عليه إيه؟"}
                  </span>
                </button>
              )}

              {/* Horizontal Category Pills (Mobile / Tablet) */}
              <div className="flex gap-2 overflow-x-auto hide-scrollbar pt-1 lg:hidden">
                <button
                  type="button"
                  onClick={() => updateParams({ category: null })}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                    activeCategory === "all"
                      ? "bg-primary text-primary-foreground"
                      : "bg-background border border-border text-muted-foreground hover:border-primary"
                  }`}
                >
                  الكل
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => updateParams({ category: cat.id })}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                      activeCategory === cat.id
                        ? "bg-primary text-primary-foreground"
                        : "bg-background border border-border text-muted-foreground hover:border-primary"
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Active Filter Chips */}
            {activeFilterCount > 0 && (
              <div className="flex flex-wrap items-center gap-2 mb-5">
                {activeCategory !== "all" && (
                  <button
                    type="button"
                    onClick={() => updateParams({ category: null })}
                    className="inline-flex items-center gap-1.5 text-xs font-bold bg-primary/10 text-primary px-3 py-1.5 rounded-full hover:bg-primary/20 transition"
                  >
                    <span>القسم: {categoryName(categories, activeCategory)}</span>
                    <X size={13} />
                  </button>
                )}
                {modelParam && (
                  <button
                    type="button"
                    onClick={() => updateParams({ model: null })}
                    className="inline-flex items-center gap-1.5 text-xs font-bold bg-primary/10 text-primary px-3 py-1.5 rounded-full hover:bg-primary/20 transition"
                  >
                    <span>متوافق مع: {modelParam}</span>
                    <X size={13} />
                  </button>
                )}
                {dealsOnly && (
                  <button
                    type="button"
                    onClick={() => updateParams({ deals: null })}
                    className="inline-flex items-center gap-1.5 text-xs font-bold bg-destructive/10 text-destructive px-3 py-1.5 rounded-full hover:bg-destructive/20 transition"
                  >
                    <span>عروض اليوم</span>
                    <X size={13} />
                  </button>
                )}
                {wishlistOnly && (
                  <button
                    type="button"
                    onClick={() => updateParams({ wishlist: null })}
                    className="inline-flex items-center gap-1.5 text-xs font-bold bg-primary/10 text-primary px-3 py-1.5 rounded-full hover:bg-primary/20 transition"
                  >
                    <span>المفضلة فقط</span>
                    <X size={13} />
                  </button>
                )}
                {(minPrice !== null || maxPrice !== null) && (
                  <button
                    type="button"
                    onClick={() => updateParams({ minPrice: null, maxPrice: null })}
                    className="inline-flex items-center gap-1.5 text-xs font-bold bg-card border border-border text-foreground px-3 py-1.5 rounded-full hover:border-destructive hover:text-destructive transition"
                  >
                    <span>
                      السعر: {minPrice ?? 0} - {maxPrice ?? "∞"} ج.م
                    </span>
                    <X size={13} />
                  </button>
                )}
                {searchQuery.trim() && (
                  <button
                    type="button"
                    onClick={() => updateParams({ q: null })}
                    className="inline-flex items-center gap-1.5 text-xs font-bold bg-card border border-border text-foreground px-3 py-1.5 rounded-full hover:border-destructive hover:text-destructive transition"
                  >
                    <span>بحث: "{searchQuery}"</span>
                    <X size={13} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="text-xs font-bold text-muted-foreground hover:text-destructive underline px-2 py-1"
                >
                  مسح الكل
                </button>
              </div>
            )}

            {/* Products Grid */}
            {isLoading ? (
              <ProductGridSkeleton count={8} />
            ) : isError ? (
              <CatalogErrorPanel
                message={error instanceof Error ? error.message : "حدث خطأ غير متوقع."}
                onRetry={() => refetch()}
              />
            ) : products.length > 0 ? (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 gap-3.5 sm:gap-5">
                  {products.map((product) => (
                    <ProductCard key={product.sku} product={product} />
                  ))}
                </div>

                <div className="mt-8 flex flex-col items-center gap-3">
                  {hasNextPage ? (
                    <button
                      type="button"
                      onClick={() => fetchNextPage()}
                      disabled={isFetchingNextPage}
                      className="inline-flex items-center gap-2 min-h-[48px] px-8 rounded-xl bg-primary hover:bg-primary-dark text-primary-foreground font-bold transition disabled:opacity-60"
                    >
                      {isFetchingNextPage ? (
                        <>
                          <Loader2 size={17} className="animate-spin" />
                          <span>جاري التحميل...</span>
                        </>
                      ) : (
                        <span>
                          عرض المزيد
                          {typeof total === "number"
                            ? ` (${Math.max(0, total - products.length)} متبقي)`
                            : ""}
                        </span>
                      )}
                    </button>
                  ) : (
                    <span className="text-xs font-semibold text-muted-foreground">
                      وصلت لآخر المنتجات في هذه النتائج
                    </span>
                  )}
                </div>
              </>
            ) : (
              <div className="bg-card border border-border rounded-2xl py-16 px-6 text-center shadow-soft">
                <div className="w-16 h-16 rounded-2xl bg-muted mx-auto flex items-center justify-center text-muted-foreground mb-4">
                  <Search size={28} />
                </div>
                <h2 className="text-lg font-bold text-foreground">
                  {emptyCopy.title}
                </h2>
                <p className="text-sm text-muted-foreground mt-1.5 max-w-md mx-auto">
                  {emptyCopy.hint}
                </p>
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="mt-6 inline-flex items-center gap-2 bg-primary hover:bg-primary-dark text-primary-foreground font-bold px-6 py-3 rounded-xl transition"
                >
                  <RotateCcw size={16} />
                  <span>{emptyCopy.action}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      <Sheet open={mobileFiltersOpen} onOpenChange={setMobileFiltersOpen}>
        <SheetContent side="right" className="w-[310px] sm:w-[360px] p-0 flex flex-col" dir="rtl">
          <SheetHeader className="p-5 border-b border-border text-right">
            <SheetTitle className="flex items-center gap-2 text-base font-bold pl-8">
              <SlidersHorizontal size={18} className="text-primary" />
              <span>فلترة المنتجات</span>
            </SheetTitle>
            <SheetDescription className="sr-only">
              تصفية المنتجات حسب القسم والسعر والماركة
            </SheetDescription>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto p-5">{renderFilterControls()}</div>

          <div className="p-4 border-t border-border bg-background">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(false)}
              className="w-full min-h-[46px] rounded-xl bg-primary hover:bg-primary-dark text-primary-foreground font-bold text-sm transition"
            >
              عرض النتائج{typeof total === "number" ? ` (${total} منتج)` : ""}
            </button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
};

export default Shop;
