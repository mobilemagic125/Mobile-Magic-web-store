import { useState, useRef, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import {
  ShoppingBag,
  Search,
  Menu,
  X,
  Heart,
  Truck,
  ShieldCheck,
  Banknote,
  Flame,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
} from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { useWishlist } from "@/contexts/WishlistContext";
import { formatPrice, STORE_CONFIG, buildWhatsAppUrl } from "@/lib/catalog";
import { useCategories, useProductCount, useSearchSuggestions } from "@/hooks/useCatalog";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import logo from "@/assets/logo-transparent.webp";
import ProductName from "@/components/ProductName";
import ProductImage from "@/components/ProductImage";

const Header = () => {
  const { totalItems, openCart } = useCart();
  const { wishlistCount } = useWishlist();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const [navEdges, setNavEdges] = useState({ start: false, end: false });
  const navigate = useNavigate();
  const location = useLocation();

  const { data: categories = [] } = useCategories();
  const { data: productCount } = useProductCount();

  // The category bar holds all 18 categories, which is more than fits at 1440
  // and far more at 768. The bar scrolls; these arrows are how a shopper finds
  // the rest, and they only appear on the side that still has something.
  const syncNav = () => {
    const el = navRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const rtl = getComputedStyle(el).direction === "rtl";
    const pos = rtl ? Math.abs(el.scrollLeft) : el.scrollLeft;
    setNavEdges({ start: pos > 2, end: pos < max - 2 });
  };

  const scrollNav = (direction: 1 | -1) => {
    const el = navRef.current;
    if (!el) return;
    const rtl = getComputedStyle(el).direction === "rtl";
    const amount = Math.max(240, Math.round(el.clientWidth * 0.7));
    el.scrollBy({ left: (rtl ? -1 : 1) * direction * amount, behavior: "smooth" });
  };

  useEffect(() => {
    const el = navRef.current;
    if (!el) return;
    syncNav();
    const observer = new ResizeObserver(syncNav);
    observer.observe(el);
    window.addEventListener("resize", syncNav);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", syncNav);
    };
  }, [categories.length]);

  // Fade the edge that still holds more categories, so a label is never just
  // sliced off mid word at the border.
  const navMask =
    navEdges.start && navEdges.end
      ? "linear-gradient(to right, transparent 0, #000 24px, #000 calc(100% - 24px), transparent 100%)"
      : navEdges.end
        ? "linear-gradient(to right, transparent 0, #000 24px)"
        : navEdges.start
          ? "linear-gradient(to right, #000 calc(100% - 24px), transparent 100%)"
          : undefined;

  // Debounce the live search so a keystroke does not hit the database.
  const [debouncedQuery, setDebouncedQuery] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 250);
    return () => clearTimeout(timer);
  }, [query]);

  const { data: suggestionData, isFetching: suggestionsLoading } = useSearchSuggestions(debouncedQuery);
  const suggestions = suggestionData ?? [];

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  useEffect(() => {
    setSearchFocused(false);
    setMobileMenuOpen(false);
  }, [location.pathname, location.search]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    setSearchFocused(false);
    setMobileSearchOpen(false);
    navigate(trimmed ? `/shop?q=${encodeURIComponent(trimmed)}` : "/shop");
  };

  const currentSearch = new URLSearchParams(location.search);
  const activeCat = currentSearch.get("category");
  const isDealsActive =
    location.pathname === "/shop" &&
    (currentSearch.get("deals") === "true" || currentSearch.get("flash") === "true");

  return (
    <>
      {/* Top Value Announcement Bar */}
      <div className="surface-dark text-surface-dark-foreground border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex items-center justify-center sm:justify-between text-[11px] sm:text-xs font-semibold gap-4">
          <div className="flex items-center gap-4 sm:gap-6 flex-wrap justify-center">
            <span className="inline-flex items-center gap-1.5">
              <Truck size={14} className="text-secondary" />
              شحن لكل محافظة بسعر شركة الشحن
            </span>
            <span className="hidden sm:inline text-white/25">|</span>
            <span className="inline-flex items-center gap-1.5">
              <Banknote size={14} className="text-secondary" />
              الدفع عند الاستلام
            </span>
            <span className="hidden sm:inline text-white/25">|</span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-secondary" />
              ضمان استبدال واسترجاع
            </span>
          </div>
          <a
            href={buildWhatsAppUrl("أهلاً Mobile Magic، محتاج مساعدة في اختيار منتج")}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden lg:inline-flex items-center gap-1.5 text-white/80 hover:text-white transition"
          >
            <MessageCircle size={14} className="text-[#25D366]" />
            <span>واتساب خدمة العملاء:</span>
            <span dir="ltr" className="font-bold text-white">
              {STORE_CONFIG.whatsappDisplay}
            </span>
          </a>
        </div>
      </div>

      {/* Main Sticky Header */}
      <header className="glass-header sticky top-0 z-40 w-full">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-3 h-16 md:h-[72px]">
            {/* Mobile Menu Trigger + Logo */}
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                className="md:hidden w-10 h-10 rounded-xl flex items-center justify-center text-foreground hover:bg-muted transition"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="فتح القائمة"
              >
                <Menu size={22} />
              </button>

              <Link to="/" className="flex items-center gap-2.5 flex-shrink-0 group">
                <img
                  src={logo}
                  alt="Mobile Magic"
                  width={40}
                  height={42}
                  className="h-9 sm:h-10 w-auto transition-transform group-hover:scale-105"
                />
                <div className="leading-none">
                  <span className="font-extrabold text-lg sm:text-xl tracking-tight text-foreground block">
                    Mobile <span className="text-primary">Magic</span>
                  </span>
                  <span className="hidden sm:block text-[10px] font-semibold text-muted-foreground mt-0.5">
                    إكسسوارات موبايلات أصلية
                  </span>
                </div>
              </Link>
            </div>

            {/* Desktop Instant Search */}
            <div ref={searchBoxRef} className="hidden md:block flex-1 max-w-xl relative">
              <form onSubmit={handleSearchSubmit} role="search">
                <div className="relative">
                  <Search
                    size={18}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
                  />
                  <input
                    type="search"
                    value={query}
                    onFocus={() => setSearchFocused(true)}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setSearchFocused(true);
                    }}
                    placeholder="ابحث عن جراب، باور بانك، شاحن، iPhone، Samsung، LITO..."
                    aria-label="ابحث في المتجر"
                    className="w-full h-11 rounded-xl bg-muted/80 hover:bg-muted focus:bg-card border border-transparent focus:border-primary focus:ring-2 focus:ring-primary/15 pr-10 pl-10 text-sm text-foreground placeholder:text-muted-foreground outline-none transition"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery("")}
                      aria-label="مسح البحث"
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-1"
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>
              </form>

              {/* Live Search Popover */}
              {searchFocused && query.trim().length > 0 && (
                <div className="absolute top-full mt-2 left-0 right-0 bg-card border border-border rounded-2xl shadow-xl overflow-hidden z-50 animate-fade-up">
                  {suggestions.length > 0 ? (
                    <>
                      <div className="divide-y divide-border/60">
                        {suggestions.map((item) => (
                          <Link
                            key={item.id}
                            to={`/product/${item.id}`}
                            onClick={() => setSearchFocused(false)}
                            className="flex items-center gap-3 p-3 hover:bg-muted/60 transition"
                          >
                            <div className="w-12 h-12 rounded-lg bg-white border border-border p-1.5 flex-shrink-0">
                              <ProductImage
                                src={item.image}
                                alt={item.name}
                                className="w-full h-full object-contain"
                                sizes="48px"
                              />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div dir="auto" className="text-sm font-bold text-foreground truncate">
                                <ProductName name={item.name} inline />
                              </div>
                              <div className="text-xs text-muted-foreground">{item.brand}</div>
                            </div>
                            <div className="text-left flex-shrink-0">
                              <div className="text-sm font-bold text-primary tabular-price">
                                {formatPrice(item.price)}
                              </div>
                              {item.discount > 0 && (
                                <span className="text-[10px] font-bold text-destructive">
                                  وفر {item.discount}%
                                </span>
                              )}
                            </div>
                          </Link>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={handleSearchSubmit}
                        className="w-full py-2.5 bg-muted/60 hover:bg-muted text-primary text-xs font-bold flex items-center justify-center gap-1.5 transition"
                      >
                        <span>عرض كل نتائج "{query}"</span>
                        <ArrowLeft size={14} />
                      </button>
                    </>
                  ) : (
                    <div className="p-6 text-center text-sm text-muted-foreground">
                      {suggestionsLoading
                        ? "جاري البحث..."
                        : `لا توجد نتائج مطابقة لـ "${query}". جرب البحث باسم الماركة أو نوع الموبايل.`}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Action Icons */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setMobileSearchOpen((v) => !v)}
                aria-label="بحث"
                className="md:hidden w-10 h-10 rounded-xl flex items-center justify-center text-foreground hover:bg-muted transition"
              >
                {mobileSearchOpen ? <X size={20} /> : <Search size={20} />}
              </button>

              {/* Hidden on a phone: the bottom bar already carries the wishlist
                  and the cart, and two of each was covering the shop. */}
              <Link
                to="/shop?wishlist=true"
                aria-label="المفضلة"
                className="hidden md:flex w-10 h-10 rounded-xl items-center justify-center text-foreground hover:bg-muted hover:text-primary transition relative"
              >
                <Heart size={20} />
                {wishlistCount > 0 && (
                  <span className="absolute top-1 left-1 min-w-[18px] h-[18px] px-1 bg-primary text-primary-foreground text-[10px] font-bold rounded-full flex items-center justify-center tabular-price">
                    {wishlistCount}
                  </span>
                )}
              </Link>

              <button
                type="button"
                onClick={openCart}
                aria-label="فتح سلة المشتريات"
                className="hidden md:flex h-10 px-3.5 rounded-xl bg-primary/10 hover:bg-primary text-primary hover:text-primary-foreground transition items-center gap-2 font-bold text-sm relative"
              >
                <ShoppingBag size={19} />
                <span className="hidden sm:inline">السلة</span>
                {totalItems > 0 && (
                  <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-destructive text-destructive-foreground text-[11px] font-bold flex items-center justify-center animate-count tabular-price">
                    {totalItems}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Mobile Expandable Search */}
          {mobileSearchOpen && (
            <form onSubmit={handleSearchSubmit} className="md:hidden pb-3 animate-fade-up">
              <div className="relative">
                <Search
                  size={17}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                />
                <input
                  type="search"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="ابحث عن منتج، ماركة أو موبايل..."
                  className="w-full h-11 rounded-xl bg-muted border border-border focus:border-primary focus:bg-card pr-10 pl-16 text-sm outline-none"
                />
                <button
                  type="submit"
                  className="absolute left-1.5 top-1.5 bottom-1.5 px-3 rounded-lg bg-primary text-primary-foreground text-xs font-bold"
                >
                  بحث
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Desktop Secondary Category Bar */}
        <div className="hidden md:block border-t border-border/60 bg-card/70">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => scrollNav(-1)}
                aria-label="الأقسام السابقة"
                className={`shrink-0 w-7 h-7 rounded-full border border-border bg-card shadow-sm flex items-center justify-center text-muted-foreground hover:text-foreground hover:border-primary/40 transition ${
                  navEdges.start ? "" : "invisible"
                }`}
              >
                <ChevronRight size={15} />
              </button>
              <nav
                ref={navRef}
                onScroll={syncNav}
                aria-label="التصفح الرئيسي"
                style={{ maskImage: navMask, WebkitMaskImage: navMask }}
                className="flex-1 min-w-0 flex items-center gap-1 overflow-x-auto hide-scrollbar py-2 text-sm font-semibold"
              >
              <Link
                to="/"
                className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition ${
                  location.pathname === "/"
                    ? "bg-primary/10 text-primary font-bold"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/70"
                }`}
              >
                الرئيسية
              </Link>
              <Link
                to="/shop"
                className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition ${
                  location.pathname === "/shop" && !activeCat && !isDealsActive
                    ? "bg-primary/10 text-primary font-bold"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/70"
                }`}
              >
                كل المنتجات
              </Link>
              <Link
                to="/shop?deals=true"
                className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition inline-flex items-center gap-1.5 ${
                  isDealsActive
                    ? "bg-destructive text-destructive-foreground font-bold"
                    : "text-destructive hover:bg-destructive/10 font-bold"
                }`}
              >
                <Flame size={15} />
                عروض اليوم
              </Link>
              <span className="h-4 w-px bg-border mx-1.5 flex-shrink-0" />
              {categories.map((cat) => {
                const isSelected = location.pathname === "/shop" && activeCat === cat.id;
                return (
                  <Link
                    key={cat.id}
                    to={`/shop?category=${cat.id}`}
                    className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition ${
                      isSelected
                        ? "bg-primary/10 text-primary font-bold"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted/70"
                    }`}
                  >
                    {cat.name}
                  </Link>
                );
              })}
              </nav>
              <button
                type="button"
                onClick={() => scrollNav(1)}
                aria-label="الأقسام التالية"
                className={`shrink-0 w-7 h-7 rounded-full border border-border bg-card shadow-sm flex items-center justify-center text-muted-foreground hover:text-foreground hover:border-primary/40 transition ${
                  navEdges.end ? "" : "invisible"
                }`}
              >
                <ChevronLeft size={15} />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <SheetContent side="right" className="w-[300px] sm:w-[340px] p-0 flex flex-col" dir="rtl">
          <SheetHeader className="p-5 border-b border-border text-right">
            <SheetTitle className="flex items-center gap-2.5 pl-8">
              <img src={logo} alt="Mobile Magic" className="h-9 w-auto" />
              <span className="font-extrabold text-lg">
                Mobile <span className="text-primary">Magic</span>
              </span>
            </SheetTitle>
            <SheetDescription className="sr-only">قائمة التنقل الرئيسية والأقسام</SheetDescription>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto p-4 space-y-5">
            <div className="space-y-1">
              <Link
                to="/"
                className="flex items-center justify-between px-3.5 py-2.5 rounded-xl font-bold text-foreground hover:bg-muted transition"
              >
                <span>الرئيسية</span>
              </Link>
              <Link
                to="/shop"
                className="flex items-center justify-between px-3.5 py-2.5 rounded-xl font-bold text-foreground hover:bg-muted transition"
              >
                <span>جميع المنتجات ({productCount ?? 0})</span>
              </Link>
              <Link
                to="/shop?deals=true"
                className="flex items-center justify-between px-3.5 py-2.5 rounded-xl font-bold text-destructive bg-destructive/5 hover:bg-destructive/10 transition"
              >
                <span className="flex items-center gap-2">
                  <Flame size={16} /> عروض اليوم والخصومات
                </span>
                </Link>
              <Link
                to="/shop?wishlist=true"
                className="flex items-center justify-between px-3.5 py-2.5 rounded-xl font-bold text-foreground hover:bg-muted transition"
              >
                <span className="flex items-center gap-2">
                  <Heart size={16} className="text-primary" /> المفضلة ({wishlistCount})
                </span>
              </Link>
            </div>

            <div>
              <div className="text-xs font-bold text-muted-foreground px-3.5 mb-2">
                تصفح حسب القسم
              </div>
              <div className="grid grid-cols-2 gap-2">
                {categories.map((cat) => (
                  <Link
                    key={cat.id}
                    to={`/shop?category=${cat.id}`}
                    className="flex items-center gap-2 p-2 rounded-xl border border-border bg-card hover:border-primary transition"
                  >
                    <img
                      src={cat.image}
                      alt={cat.name}
                      className="w-7 h-7 rounded-lg object-contain bg-white p-0.5 flex-shrink-0"
                    />
                    {/* The full name, wrapped: the two-column menu has no room
                        for «جرابات وموبايل كفرز» on one line at 390. */}
                    <span className="text-[11px] font-bold text-foreground leading-[1.3] break-words">
                      {cat.name}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </div>

          <div className="p-4 border-t border-border bg-muted/40">
            <a
              href={buildWhatsAppUrl("أهلاً Mobile Magic، محتاج استفسر عن منتج")}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[44px] rounded-xl bg-[#25D366] hover:bg-[#1fb85a] text-white font-bold text-sm flex items-center justify-center gap-2 transition"
            >
              <MessageCircle size={18} />
              <span>تواصل معنا عبر واتساب</span>
            </a>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
};

export default Header;
