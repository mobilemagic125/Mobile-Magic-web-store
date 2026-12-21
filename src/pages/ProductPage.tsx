import { useEffect, useRef, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import {
  Check,
  Truck,
  ShieldCheck,
  Flame,
  Minus,
  Plus,
  ShoppingBag,
  Heart,
  Share2,
  MessageCircle,
  Banknote,
  ZoomIn,
  X,
  ArrowLeft,
  PackageCheck,
  AlertTriangle,
  BellRing,
} from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { useWishlist } from "@/contexts/WishlistContext";
import {
  categoryName,
  formatPrice,
  buildWhatsAppUrl,
  getProductSpecs,
  getSiteUrl,
  isPurchasable,
  STORE_CONFIG,
} from "@/lib/catalog";
import { useCategories, useProduct, useRelatedProducts } from "@/hooks/useCatalog";
import ProductCard from "@/components/ProductCard";
import SEO from "@/components/SEO";
import { ProductGridSkeleton } from "@/components/CatalogStates";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { countedNoun, PIECE_FORMS } from "@/lib/arabic";
import { brandContradictsName } from "@/lib/brand";
import ProductName from "@/components/ProductName";
import ProductImage from "@/components/ProductImage";
import ProductReviews from "@/components/ProductReviews";
import StarRating from "@/components/StarRating";
import { useProductRating } from "@/hooks/useReviews";
import { formatAverage, reviewCountLabel } from "@/lib/reviews";

const ProductPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart, openCart } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const { data: categories = [] } = useCategories();
  const { data: product, isLoading, isError, error } = useProduct(id);
  const { data: relatedProducts = [] } = useRelatedProducts(product);
  // The card line: one count and one mean, batched with every other card.
  const rating = useProductRating(product?.sku);

  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [selectedImage, setSelectedImage] = useState(0);
  // The sticky buy bar only appears once the real buy buttons have scrolled
  // away, so it never sits on top of the product title or the price.
  const [showStickyBuyBar, setShowStickyBuyBar] = useState(false);
  const buyBoxRef = useRef<HTMLDivElement | null>(null);

  // Reset local state cleanly when switching between products
  useEffect(() => {
    setQuantity(1);
    setAdded(false);
    setZoomOpen(false);
    setSelectedImage(0);
    setShowStickyBuyBar(false);
  }, [id]);

  useEffect(() => {
    const node = buyBoxRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => setShowStickyBuyBar(!entry.isIntersecting && entry.boundingClientRect.top < 0),
      { threshold: 0 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [product?.sku]);

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="h-6 w-48 rounded bg-muted animate-pulse mb-6" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6 aspect-square rounded-3xl bg-muted/70 animate-pulse" />
          <div className="lg:col-span-6 space-y-4">
            <div className="h-5 w-24 rounded bg-muted animate-pulse" />
            <div className="h-9 w-3/4 rounded bg-muted animate-pulse" />
            <div className="h-24 rounded-2xl bg-muted/70 animate-pulse" />
            <div className="h-14 rounded-xl bg-muted/70 animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="max-w-lg mx-auto text-center py-24 px-4">
        <SEO title="تعذر تحميل المنتج | Mobile Magic" description="حدث خطأ أثناء تحميل بيانات المنتج." />
        <div className="w-16 h-16 rounded-2xl bg-destructive/10 text-destructive mx-auto flex items-center justify-center mb-5">
          <AlertTriangle size={28} />
        </div>
        <h1 className="text-2xl font-bold text-foreground mb-2">تعذر تحميل المنتج</h1>
        <p className="text-sm text-muted-foreground mb-6">
          {error instanceof Error ? error.message : "حاول تحديث الصفحة بعد قليل."}
        </p>
        <Link
          to="/shop"
          className="inline-flex items-center gap-2 bg-primary hover:bg-primary-dark text-primary-foreground font-bold px-7 py-3 rounded-xl shadow-float transition"
        >
          <span>العودة إلى المتجر</span>
          <ArrowLeft size={16} />
        </Link>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-lg mx-auto text-center py-24 px-4">
        <SEO title="المنتج غير موجود | Mobile Magic" description="تعذر العثور على المنتج المطلوب." />
        <div className="w-16 h-16 rounded-2xl bg-muted mx-auto flex items-center justify-center text-muted-foreground mb-5">
          <ShoppingBag size={28} />
        </div>
        <h1 className="text-2xl font-bold text-foreground mb-2">المنتج غير موجود</h1>
        <p className="text-sm text-muted-foreground mb-6">
          قد يكون الرابط غير صحيح أو تم تحديث اسم المنتج. يمكنك تصفح جميع المنتجات المتاحة الآن.
        </p>
        <Link
          to="/shop"
          className="inline-flex items-center gap-2 bg-primary hover:bg-primary-dark text-primary-foreground font-bold px-7 py-3 rounded-xl shadow-float transition"
        >
          <span>العودة إلى المتجر</span>
          <ArrowLeft size={16} />
        </Link>
      </div>
    );
  }

  const galleryImages = product.images.length > 0 ? product.images : [product.image];
  const activeImage = galleryImages[Math.min(selectedImage, galleryImages.length - 1)];
  const saved = Math.max(0, product.originalPrice - product.price);
  const priceMissing = product.price <= 0;
  const purchasable = isPurchasable(product);
  const maxStock = Math.max(1, product.stock);
  const outOfStock = !priceMissing && product.stock <= 0;
  const lowStock = purchasable && product.stock <= 5;
  const wishlisted = isWishlisted(product.sku);
  const specs = getProductSpecs(product, categoryName(categories, product.category));
  const productUrl = `${getSiteUrl()}/product/${encodeURIComponent(product.sku)}`;

  const handleAddToCart = () => {
    if (!purchasable) return;
    const ok = addToCart(product, quantity);
    if (!ok) {
      toast.info(`وصلت للحد الأقصى المتوفر في المخزن (${countedNoun(product.stock, PIECE_FORMS)})`);
      return;
    }
    setAdded(true);
    toast.success("تمت الإضافة إلى سلة المشتريات", {
      description: `${product.name} × ${quantity}`,
      action: {
        label: "عرض السلة",
        onClick: () => openCart(),
      },
    });
    setTimeout(() => setAdded(false), 1800);
  };

  const handleBuyNow = () => {
    if (!purchasable) return;
    addToCart(product, quantity);
    navigate("/checkout");
  };

  const handleWishlist = () => {
    const nowAdded = toggleWishlist(product);
    toast.success(nowAdded ? "تم حفظ المنتج في المفضلة" : "تمت الإزالة من المفضلة");
  };

  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: product.name, text: product.description, url });
        return;
      } catch {
        // user cancelled share sheet
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success("تم نسخ رابط المنتج");
    } catch {
      toast.info("يمكنك نسخ الرابط من شريط العنوان");
    }
  };

  const siteUrl = getSiteUrl();
  // The brand column is sometimes the phone a part fits rather than its maker.
  // Where the name already names a different maker, the brand is not printed.
  const brandIsMisleading = brandContradictsName(product.name, product.brand);

  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name: product.name,
      ...(product.description ? { description: product.description } : {}),
      ...(!brandIsMisleading && product.brand ? { brand: { "@type": "Brand", name: product.brand } } : {}),
      sku: product.sku,
      ...(product.image && product.image !== "/placeholder.svg" ? { image: [product.image] } : {}),
      // Google only gets a rating when real customers left one.
      ...(rating && rating.count > 0
        ? {
            aggregateRating: {
              "@type": "AggregateRating",
              ratingValue: formatAverage(rating.average),
              reviewCount: rating.count,
              bestRating: 5,
              worstRating: 1,
            },
          }
        : {}),
      offers: {
        "@type": "Offer",
        ...(siteUrl ? { url: productUrl } : {}),
        priceCurrency: "EGP",
        price: product.price,
        availability:
          product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
        itemCondition: "https://schema.org/NewCondition",
        // The returns page: 14 days from delivery for any reason at no cost,
        // and 30 days where the item is defective or not as described.
        // Schema.org carries one number of days, so the markup states the
        // unconditional window (the stricter of the two) and links the page
        // that states the longer one; a customer is never promised more than
        // the shop gives.
        hasMerchantReturnPolicy: {
          "@type": "MerchantReturnPolicy",
          applicableCountry: "EG",
          returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
          merchantReturnDays: 14,
          returnFees: "https://schema.org/FreeReturn",
          customerRemorseReturnFees: "https://schema.org/FreeReturn",
          itemDefectReturnFees: "https://schema.org/FreeReturn",
          ...(siteUrl ? { merchantReturnLink: `${siteUrl}/returns` } : {}),
        },
      },
    },
    ...(siteUrl
      ? [
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "الرئيسية", item: siteUrl },
              { "@type": "ListItem", position: 2, name: "المتجر", item: `${siteUrl}/shop` },
              {
                "@type": "ListItem",
                position: 3,
                name: categoryName(categories, product.category),
                item: `${siteUrl}/shop?category=${encodeURIComponent(product.category)}`,
              },
              {
                "@type": "ListItem",
                position: 4,
                name: product.name,
                item: productUrl,
              },
            ],
          },
        ]
      : []),
  ];

  // Out of stock: the shopper asks us on WhatsApp and a person replies when it
  // lands. Nothing is stored and nothing is sent automatically.
  const restockUrl = buildWhatsAppUrl(
    `أهلاً Mobile Magic، عايز أعرف لما المنتج ده يرجع للمخزون:\n${product.name}\nكود المنتج: ${product.sku}`,
  );

  const whatsappProductUrl = buildWhatsAppUrl(
    `أهلاً Mobile Magic، عندي استفسار بخصوص المنتج:\n${product.name}\nكود المنتج: ${product.sku}\nالسعر: ${formatPrice(product.price)}`,
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-36 md:pb-14">
      <SEO
        title={`${product.name} | Mobile Magic`}
        description={`${product.name}${!brandIsMisleading && product.brand ? ` من ${product.brand}` : ""} بسعر ${formatPrice(
          product.price,
        )} مع ضمان استبدال واسترجاع والدفع عند الاستلام في مصر.`}
        canonicalPath={`/product/${encodeURIComponent(product.sku)}`}
        ogType="product"
        structuredData={structuredData}
      />

      {/* Breadcrumbs */}
      <nav
        aria-label="مسار التنقل"
        className="text-xs sm:text-sm text-muted-foreground mb-6 flex items-center gap-2 flex-wrap"
      >
        <Link to="/" className="hover:text-primary transition">
          الرئيسية
        </Link>
        <span aria-hidden="true">/</span>
        <Link to="/shop" className="hover:text-primary transition">
          المتجر
        </Link>
        {product.category && (
          <>
            <span aria-hidden="true">/</span>
            <Link
              to={`/category/${encodeURIComponent(product.category)}`}
              className="hover:text-primary transition"
            >
              {categoryName(categories, product.category)}
            </Link>
          </>
        )}
        <span aria-hidden="true">/</span>
        <span dir="auto" className="font-bold text-foreground truncate max-w-[220px] sm:max-w-md">
          <ProductName name={product.name} inline />
        </span>
      </nav>

      {/* Main Product Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Studio Image */}
        <div className="lg:col-span-6 lg:sticky lg:top-32">
          <div className="bg-white border border-border rounded-3xl p-6 sm:p-10 aspect-square flex items-center justify-center relative shadow-soft overflow-hidden group">
            {product.discount > 0 && (
              <div className="absolute top-4 right-4 z-10 bg-price text-white text-xs sm:text-sm font-bold px-3 py-1.5 rounded-xl shadow-sm tabular-price">
                خصم {product.discount}%
              </div>
            )}

            <div className="absolute top-4 left-4 z-10 flex flex-col gap-2">
              <button
                type="button"
                onClick={handleWishlist}
                aria-label={wishlisted ? "إزالة من المفضلة" : "إضافة إلى المفضلة"}
                className={`w-10 h-10 rounded-xl border flex items-center justify-center transition shadow-sm ${
                  wishlisted
                    ? "bg-destructive/10 border-destructive/30 text-destructive"
                    : "bg-white/95 border-border text-muted-foreground hover:text-destructive"
                }`}
              >
                <Heart size={18} className={wishlisted ? "fill-current" : ""} />
              </button>

              <button
                type="button"
                onClick={handleShare}
                aria-label="مشاركة رابط المنتج"
                className="w-10 h-10 rounded-xl border border-border bg-white/95 text-muted-foreground hover:text-primary flex items-center justify-center transition shadow-sm"
              >
                <Share2 size={17} />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setZoomOpen(true)}
              aria-label="تكبير صورة المنتج"
              className="w-full h-full flex items-center justify-center cursor-zoom-in"
            >
              <ProductImage
                src={activeImage}
                alt={product.name}
                width={540}
                height={540}
                sizes="(max-width: 1024px) 100vw, 640px"
                className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-500"
              />
            </button>

            <button
              type="button"
              onClick={() => setZoomOpen(true)}
              aria-label="عرض بالحجم الكامل"
              className="absolute bottom-4 left-4 inline-flex items-center gap-1.5 text-xs font-bold bg-background/90 backdrop-blur-sm border border-border px-3 py-1.5 rounded-lg text-muted-foreground hover:text-primary transition"
            >
              <ZoomIn size={14} />
              <span>تكبير</span>
            </button>
          </div>

          {galleryImages.length > 1 && (
            <div className="flex gap-3 overflow-x-auto hide-scrollbar mt-4">
              {galleryImages.map((img, idx) => (
                <button
                  type="button"
                  key={`${img}-${idx}`}
                  onClick={() => setSelectedImage(idx)}
                  aria-label={`عرض الصورة ${idx + 1} من ${galleryImages.length}`}
                  aria-current={selectedImage === idx}
                  className={`w-20 h-20 rounded-xl p-2 bg-white flex-shrink-0 transition ${
                    selectedImage === idx
                      ? "border-2 border-primary shadow-sm"
                      : "border border-border hover:border-primary/50 opacity-75"
                  }`}
                >
                  <ProductImage
                    src={img}
                    className="w-full h-full object-contain"
                    alt={`${product.name} — صورة ${idx + 1}`}
                    sizes="80px"
                    loading="lazy"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Details Column */}
        <div className="lg:col-span-6 space-y-5">
          {/* Brand + code */}
          <div className="flex items-center justify-between flex-wrap gap-3">
            {product.brand && !brandIsMisleading ? (
              <Link
                to={`/shop?q=${encodeURIComponent(product.brand)}`}
                className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary bg-primary/10 px-3 py-1 rounded-full hover:bg-primary/15 transition"
              >
                {product.brand}
              </Link>
            ) : (
              <span />
            )}
            <span className="text-xs font-semibold text-muted-foreground tabular-price" dir="ltr">
              {product.sku}
            </span>
          </div>

          {/* Product Name */}
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
            <ProductName name={product.name} lines={0} />
          </h1>

          {/* Rating: only when the product actually has reviews. */}
          {rating && rating.count > 0 && (
            <a
              href="#reviews"
              className="inline-flex items-center gap-2 -mt-1 text-sm hover:underline decoration-primary/40 underline-offset-4"
            >
              <StarRating value={rating.average} size={15} />
              <span className="font-bold text-foreground tabular-price">
                {formatAverage(rating.average)}
              </span>
              <span className="text-muted-foreground">· {reviewCountLabel(rating.count)}</span>
            </a>
          )}

          {/* Price Block */}
          <div className="bg-card border border-border rounded-2xl p-4 sm:p-5 shadow-soft">
            {priceMissing ? (
              <div className="text-lg font-bold text-muted-foreground">
                السعر قيد التحديث — المنتج غير متاح للطلب حالياً
              </div>
            ) : (
              <div className="flex items-baseline gap-3 flex-wrap">
                <div className="font-bold text-3xl sm:text-4xl text-price tabular-price">
                  {formatPrice(product.price)}
                </div>
                {product.originalPrice > product.price && (
                  <div className="text-base sm:text-lg text-muted-foreground line-through tabular-price">
                    {formatPrice(product.originalPrice)}
                  </div>
                )}
                {saved > 0 && (
                  <span className="text-xs sm:text-sm font-bold text-success bg-success/10 px-2.5 py-1 rounded-lg tabular-price">
                    وفر {formatPrice(saved)}
                  </span>
                )}
              </div>
            )}

            {/* Stock & Shipping Pill */}
            <div className="mt-3 pt-3 border-t border-border/70 flex flex-wrap items-center gap-3 text-xs font-bold">
              {outOfStock ? (
                <span className="text-destructive">غير متوفر حالياً</span>
              ) : lowStock ? (
                <span className="inline-flex items-center gap-1.5 text-destructive">
                  <Flame size={15} className="animate-pulse-soft" />
                  باقي {countedNoun(product.stock, PIECE_FORMS)} فقط في المخزن
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-success">
                  <PackageCheck size={15} />
                  متوفر وجاهز للشحن ({countedNoun(product.stock, PIECE_FORMS)})
                </span>
              )}

              <span className="text-border">|</span>

              <span className="inline-flex items-center gap-1.5 text-primary">
                <Truck size={15} />
                الشحن حسب المحافظة، وبيتحسب في صفحة إتمام الطلب
              </span>
            </div>
          </div>

          {/* Compatibility */}
          {product.compatibility && (
            <div className="bg-primary/5 border border-primary/15 rounded-xl p-3.5">
              <div className="text-xs font-bold text-primary mb-1">متوافق مع</div>
              <div className="text-sm font-semibold text-foreground leading-relaxed">
                {product.compatibility}
              </div>
            </div>
          )}

          {/* Description */}
          {product.description && (
            <p className="text-muted-foreground text-sm sm:text-base leading-relaxed whitespace-pre-line">
              {product.description}
            </p>
          )}

          {/* Quantity + Dual Purchase Actions */}
          <div className="pt-2 space-y-3">
            <div className={`flex items-center gap-3 ${outOfStock ? "hidden" : ""}`}>
              <span className="text-sm font-bold text-foreground">الكمية:</span>
              <div className="inline-flex items-center border border-border rounded-xl bg-card overflow-hidden">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={quantity <= 1}
                  aria-label="تقليل الكمية"
                  className="w-11 h-11 flex items-center justify-center hover:bg-muted transition disabled:opacity-40"
                >
                  <Minus size={15} />
                </button>
                <span className="w-12 text-center font-bold text-base tabular-price">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(maxStock, q + 1))}
                  disabled={quantity >= maxStock}
                  aria-label="زيادة الكمية"
                  className="w-11 h-11 flex items-center justify-center hover:bg-muted transition disabled:opacity-40"
                >
                  <Plus size={15} />
                </button>
              </div>
              {quantity > 1 && !priceMissing && (
                <span className="text-xs font-bold text-muted-foreground tabular-price">
                  الإجمالي: {formatPrice(product.price * quantity)}
                </span>
              )}
            </div>

            <div ref={buyBoxRef} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {outOfStock && (
                <div className="sm:col-span-2 space-y-2">
                  <a
                    href={restockUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[52px] w-full rounded-xl font-bold text-base bg-[#25D366] hover:bg-[#1fb85a] text-white shadow-float flex items-center justify-center gap-2 transition active:scale-[0.99]"
                  >
                    <BellRing size={19} />
                    <span>بلغني لما يرجع</span>
                  </a>
                  <p className="text-xs text-muted-foreground text-center">
                    هتفتحلك رسالة واتساب فيها اسم المنتج وكوده، وبنرد عليك أول ما يرجع.
                  </p>
                </div>
              )}
              <button
                type="button"
                onClick={handleAddToCart}
                disabled={!purchasable}
                className={`min-h-[52px] rounded-xl font-bold text-base flex items-center justify-center gap-2 transition active:scale-[0.99] ${outOfStock ? "hidden" : ""} ${
                  added
                    ? "bg-success text-success-foreground shadow-md"
                    : "bg-primary hover:bg-primary-dark text-primary-foreground shadow-float"
                } disabled:opacity-50`}
              >
                {added ? <Check size={19} /> : <ShoppingBag size={19} />}
                <span>{added ? "تمت الإضافة للسلة" : "أضف إلى السلة"}</span>
              </button>

              <button
                type="button"
                onClick={handleBuyNow}
                disabled={!purchasable}
                className={`min-h-[52px] rounded-xl font-bold text-base bg-card border-2 border-primary/30 text-primary hover:bg-primary/5 hover:border-primary/50 items-center justify-center gap-2 transition active:scale-[0.99] disabled:opacity-50 ${outOfStock ? "hidden" : "flex"}`}
              >
                <span>اطلب الآن فوراً</span>
                <ArrowLeft size={17} />
              </button>
            </div>

            <a
              href={whatsappProductUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`w-full min-h-[46px] rounded-xl border border-[#25D366]/40 bg-[#25D366]/10 hover:bg-[#25D366]/15 text-[#128C4A] font-bold text-sm items-center justify-center gap-2 transition ${outOfStock ? "hidden" : "flex"}`}
            >
              <MessageCircle size={18} />
              <span>استفسر أو اطلب هذا المنتج عبر واتساب</span>
            </a>
          </div>

          {/* Trust Micro-Grid */}
          <div className="grid grid-cols-3 gap-2.5 pt-2">
            <div className="bg-card border border-border rounded-xl p-3 text-center">
              <Banknote size={19} className="text-primary mx-auto mb-1.5" />
              <div className="text-xs font-bold text-foreground">دفع عند الاستلام</div>
            </div>
            <div className="bg-card border border-border rounded-xl p-3 text-center">
              <Truck size={19} className="text-primary mx-auto mb-1.5" />
              <div className="text-xs font-bold text-foreground">توصيل 24-48 ساعة</div>
            </div>
            <div className="bg-card border border-border rounded-xl p-3 text-center">
              <ShieldCheck size={19} className="text-primary mx-auto mb-1.5" />
              <div className="text-xs font-bold text-foreground">ضمان استبدال واسترجاع</div>
            </div>
          </div>
        </div>
      </div>

      {/* Detailed Tabs: Specs & Shipping */}
      <section className="mt-12 bg-card border border-border rounded-2xl p-5 sm:p-7 shadow-soft">
        <Tabs defaultValue="specs" dir="rtl">
          <TabsList className="w-full sm:w-auto bg-muted p-1 rounded-xl h-auto flex-wrap">
            <TabsTrigger value="specs" className="rounded-lg font-bold text-sm px-5 py-2.5">
              المواصفات الفنية
            </TabsTrigger>
            <TabsTrigger value="shipping" className="rounded-lg font-bold text-sm px-5 py-2.5">
              الشحن والضمان
            </TabsTrigger>
          </TabsList>

          <TabsContent value="specs" className="mt-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {specs.map((spec) => (
                <div
                  key={spec.label}
                  className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-background border border-border/70 text-sm"
                >
                  <span className="text-muted-foreground font-semibold">{spec.label}</span>
                  <span className="font-bold text-foreground text-left">{spec.value}</span>
                </div>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="shipping" className="mt-5 space-y-3 text-sm text-muted-foreground leading-relaxed">
            <div className="p-4 rounded-xl bg-background border border-border/70 flex items-start gap-3">
              <Truck size={20} className="text-primary mt-0.5 flex-shrink-0" />
              <div>
                <div className="font-bold text-foreground mb-1">مدة وتكلفة الشحن</div>
                <p>
                  القاهرة والجيزة خلال 24-48 ساعة عمل، وباقي محافظات مصر خلال 2-5 أيام عمل. سعر
                  الشحن بيختلف من محافظة لمحافظة حسب سعر شركة الشحن، وبيظهر في صفحة إتمام الطلب
                  قبل تأكيد الطلب.
                </p>
              </div>
            </div>
            <div className="p-4 rounded-xl bg-background border border-border/70 flex items-start gap-3">
              <ShieldCheck size={20} className="text-primary mt-0.5 flex-shrink-0" />
              <div>
                <div className="font-bold text-foreground mb-1">الضمان والدفع عند الاستلام</div>
                <p>
                  جميع منتجات Mobile Magic أصلية وتخضع لفحص الجودة قبل الشحن مع ضمان استبدال واسترجاع وإمكانية الدفع كاش عند الاستلام.
                </p>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </section>

      {/* Reviews */}
      <ProductReviews sku={product.sku} productName={product.name} />

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="mt-14">
          <div className="flex items-end justify-between gap-4 mb-6">
            <div>
              <span className="text-xs font-bold text-primary uppercase tracking-wider">
                قد يعجبك أيضاً
              </span>
              <h2 className="text-2xl font-bold text-foreground mt-1">منتجات مقترحة لك</h2>
            </div>
            {product.category && (
              <Link
                to={`/shop?category=${encodeURIComponent(product.category)}`}
                className="inline-flex items-center gap-1 text-sm font-bold text-primary hover:underline"
              >
                <span>المزيد في {categoryName(categories, product.category)}</span>
                <ArrowLeft size={15} />
              </Link>
            )}
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
            {relatedProducts.map((rel) => (
              <ProductCard key={rel.sku} product={rel} />
            ))}
          </div>
        </section>
      )}

      {/* Mobile buy bar: appears only after the page's own buttons scroll away */}
      <div
        className={`md:hidden fixed bottom-16 left-0 right-0 bg-card/95 backdrop-blur-md px-3.5 py-2.5 border-t border-border shadow-[0_-6px_20px_rgba(15,23,42,0.08)] z-30 flex items-center gap-2.5 transition-transform duration-200 ${
          showStickyBuyBar ? "translate-y-0" : "translate-y-[130%] pointer-events-none"
        }`}
        aria-hidden={!showStickyBuyBar}
      >
        <div className="flex-shrink-0">
          <div className="text-[10px] text-muted-foreground font-semibold">
            {outOfStock ? "السعر" : "الإجمالي"}
          </div>
          <div className="font-bold text-price text-base tabular-price">
            {priceMissing ? "—" : formatPrice(product.price * quantity)}
          </div>
        </div>
        {outOfStock ? (
          <a
            href={restockUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 min-h-[44px] rounded-xl bg-[#25D366] text-white font-bold text-sm shadow-float flex items-center justify-center gap-1.5"
          >
            <BellRing size={16} />
            <span>بلغني لما يرجع</span>
          </a>
        ) : (
          <>
            <button
              type="button"
              onClick={handleAddToCart}
              disabled={!purchasable}
              className="flex-1 min-h-[44px] rounded-xl bg-primary text-primary-foreground font-bold text-xs sm:text-sm shadow-float flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <ShoppingBag size={16} />
              <span>{added ? "تمت الإضافة" : "أضف للسلة"}</span>
            </button>
            <button
              type="button"
              onClick={handleBuyNow}
              disabled={!purchasable}
              className="flex-1 min-h-[44px] rounded-xl bg-card border-2 border-primary/30 text-primary font-bold text-xs sm:text-sm flex items-center justify-center gap-1 disabled:opacity-50"
            >
              <span>اطلب الآن</span>
              <ArrowLeft size={15} />
            </button>
          </>
        )}
      </div>

      {/* Lightbox Zoom Modal */}
      {zoomOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="عرض صورة المنتج بالحجم الكامل"
          onClick={() => setZoomOpen(false)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-up"
        >
          <button
            type="button"
            onClick={() => setZoomOpen(false)}
            aria-label="إغلاق التكبير"
            className="absolute top-5 left-5 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition"
          >
            <X size={22} />
          </button>
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl p-6 max-w-2xl w-full max-h-[85vh] flex items-center justify-center shadow-2xl"
          >
            <img
              src={activeImage}
              alt={product.name}
              className="max-h-[72vh] w-auto object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default ProductPage;
