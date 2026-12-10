import { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import {
  Star,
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
} from "lucide-react";
import { products } from "@/data/products";
import { useCart } from "@/contexts/CartContext";
import { useWishlist } from "@/contexts/WishlistContext";
import {
  getCategoryName,
  getProductVariants,
  getRelatedProducts,
  getProductSpecs,
  formatPrice,
  buildWhatsAppUrl,
  STORE_CONFIG,
  getSiteUrl,
} from "@/lib/catalog";
import ProductCard from "@/components/ProductCard";
import SEO from "@/components/SEO";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";

const ProductPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart, openCart } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();

  const product = products.find((p) => p.id === id);
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [selectedImage, setSelectedImage] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);

  // Reset local state cleanly when switching between product variants or related products
  useEffect(() => {
    setQuantity(1);
    setSelectedImage(0);
    setAdded(false);
    setZoomOpen(false);
  }, [id]);

  if (!product) {
    return (
      <div className="max-w-lg mx-auto text-center py-24 px-4">
        <SEO title="المنتج غير موجود | Mobile Magic" description="تعذر العثور على المنتج المطلوب." />
        <div className="w-16 h-16 rounded-2xl bg-muted mx-auto flex items-center justify-center text-muted-foreground mb-5">
          <ShoppingBag size={28} />
        </div>
        <h1 className="text-2xl font-black text-foreground mb-2">المنتج غير موجود</h1>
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

  const allImages =
    product.images && product.images.length > 0 ? product.images : [product.image];
  const saved = Math.max(0, product.originalPrice - product.price);
  const maxStock = Math.max(1, product.stock);
  const outOfStock = product.stock <= 0;
  const lowStock = product.stock > 0 && product.stock <= 5;
  const wishlisted = isWishlisted(product.id);
  const variantGroup = getProductVariants(product);
  const relatedProducts = getRelatedProducts(product, 4);
  const specs = getProductSpecs(product);
  const categoryName = getCategoryName(product.category);
  const qualifiesFreeShipping = product.price * quantity >= STORE_CONFIG.freeShippingThreshold;

  const fullStars = Math.floor(product.rating);
  const hasHalfStar = product.rating - fullStars >= 0.4;

  const handleAddToCart = () => {
    if (outOfStock) return;
    const ok = addToCart(product, quantity);
    if (!ok) {
      toast.info(`وصلت للحد الأقصى المتوفر في المخزن (${product.stock} قطعة)`);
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
    if (outOfStock) return;
    addToCart(product, quantity);
    navigate("/checkout");
  };

  const handleWishlist = () => {
    const nowAdded = toggleWishlist(product.id);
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
  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name: product.name,
      description: product.description,
      brand: { "@type": "Brand", name: product.brand },
      sku: product.id,
      offers: {
        "@type": "Offer",
        ...(siteUrl ? { url: `${siteUrl}/product/${product.id}` } : {}),
        priceCurrency: "EGP",
        price: product.price,
        availability:
          product.stock > 0
            ? "https://schema.org/InStock"
            : "https://schema.org/OutOfStock",
        itemCondition: "https://schema.org/NewCondition",
      },
      aggregateRating: {
        "@type": "AggregateRating",
        ratingValue: product.rating.toFixed(1),
        reviewCount: product.reviewCount,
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
                name: categoryName,
                item: `${siteUrl}/shop?category=${product.category}`,
              },
              {
                "@type": "ListItem",
                position: 4,
                name: product.name,
                item: `${siteUrl}/product/${product.id}`,
              },
            ],
          },
        ]
      : []),
  ];

  const whatsappProductUrl = buildWhatsAppUrl(
    `أهلاً Mobile Magic، عندي استفسار بخصوص المنتج:\n${product.name}\nالسعر: ${formatPrice(product.price)}`,
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-36 md:pb-14">
      <SEO
        title={`${product.name} | Mobile Magic`}
        description={`${product.description} السعر ${product.price} ج.م مع ضمان استبدال حقيقي والدفع عند الاستلام في مصر.`}
        canonicalPath={`/product/${product.id}`}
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
        <span aria-hidden="true">/</span>
        <Link
          to={`/shop?category=${product.category}`}
          className="hover:text-primary transition"
        >
          {categoryName}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="font-bold text-foreground truncate max-w-[220px] sm:max-w-md">
          {product.name}
        </span>
      </nav>

      {/* Main Product Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Studio Image Gallery */}
        <div className="lg:col-span-6 lg:sticky lg:top-32">
          <div className="bg-white border border-border rounded-3xl p-6 sm:p-10 aspect-square flex items-center justify-center relative shadow-soft overflow-hidden group">
            {product.discount > 0 && (
              <div className="absolute top-4 right-4 z-10 bg-destructive text-destructive-foreground text-xs sm:text-sm font-extrabold px-3 py-1.5 rounded-xl shadow-sm tabular-price">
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
              <img
                src={allImages[selectedImage]}
                alt={product.name}
                width={540}
                height={540}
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

          {allImages.length > 1 && (
            <div className="flex gap-3 overflow-x-auto hide-scrollbar mt-4">
              {allImages.map((img, idx) => (
                <button
                  type="button"
                  key={idx}
                  onClick={() => setSelectedImage(idx)}
                  aria-label={`عرض الصورة ${idx + 1}`}
                  className={`w-20 h-20 rounded-xl p-2 bg-white flex-shrink-0 transition ${
                    selectedImage === idx
                      ? "border-2 border-primary shadow-sm"
                      : "border border-border hover:border-primary/50 opacity-75"
                  }`}
                >
                  <img src={img} className="w-full h-full object-contain" alt="" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Details Column */}
        <div className="lg:col-span-6 space-y-5">
          {/* Brand + Rating */}
          <div className="flex items-center justify-between flex-wrap gap-3">
            <Link
              to={`/shop?brand=${encodeURIComponent(product.brand)}`}
              className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-primary bg-primary/10 px-3 py-1 rounded-full hover:bg-primary/15 transition"
            >
              {product.brand}
            </Link>

            <div className="flex items-center gap-2 text-sm">
              <div className="flex items-center gap-0.5 text-warning" aria-hidden="true">
                {Array.from({ length: 5 }).map((_, i) => {
                  const filled = i < fullStars;
                  const half = i === fullStars && hasHalfStar;
                  return (
                    <Star
                      key={i}
                      size={15}
                      className={
                        filled
                          ? "fill-warning text-warning"
                          : half
                            ? "fill-warning/50 text-warning"
                            : "text-border"
                      }
                    />
                  );
                })}
              </div>
              <span className="font-bold text-foreground tabular-price">
                {product.rating.toFixed(1)}
              </span>
              <span className="text-xs text-muted-foreground tabular-price">
                ({product.reviewCount} تقييم • تم بيع +{product.sold})
              </span>
            </div>
          </div>

          {/* Product Name */}
          <h1 className="text-2xl sm:text-3xl font-black text-foreground leading-snug">
            {product.name}
          </h1>

          {/* Price Block */}
          <div className="bg-card border border-border rounded-2xl p-4 sm:p-5 shadow-soft">
            <div className="flex items-baseline gap-3 flex-wrap">
              <div className="font-black text-3xl sm:text-4xl text-primary tabular-price">
                {formatPrice(product.price)}
              </div>
              {product.originalPrice > product.price && (
                <div className="text-base sm:text-lg text-muted-foreground line-through tabular-price">
                  {formatPrice(product.originalPrice)}
                </div>
              )}
              {saved > 0 && (
                <span className="text-xs sm:text-sm font-extrabold text-success bg-success/10 px-2.5 py-1 rounded-lg tabular-price">
                  وفر {formatPrice(saved)}
                </span>
              )}
            </div>

            {/* Stock & Shipping Pill */}
            <div className="mt-3 pt-3 border-t border-border/70 flex flex-wrap items-center gap-3 text-xs font-bold">
              {outOfStock ? (
                <span className="text-destructive">غير متوفر حالياً</span>
              ) : lowStock ? (
                <span className="inline-flex items-center gap-1.5 text-destructive">
                  <Flame size={15} className="animate-pulse-soft" />
                  باقي {product.stock} قطع فقط في المخزن
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-success">
                  <PackageCheck size={15} />
                  متوفر وجاهز للشحن ({product.stock} قطعة)
                </span>
              )}

              <span className="text-border">|</span>

              <span className="inline-flex items-center gap-1.5 text-primary">
                <Truck size={15} />
                {qualifiesFreeShipping
                  ? "مؤهل للشحن المجاني فوراً!"
                  : `شحن مجاني للطلبات فوق ${STORE_CONFIG.freeShippingThreshold} ج.م`}
              </span>
            </div>
          </div>

          {/* Variant / Model Switcher (100% Real Sibling Products in Catalog) */}
          {variantGroup && (
            <div className="space-y-2.5">
              <div className="text-sm font-extrabold text-foreground">
                {variantGroup.label}:
              </div>
              <div className="flex flex-wrap gap-2">
                {variantGroup.options.map((opt) => (
                  <Link
                    key={opt.id}
                    to={`/product/${opt.id}`}
                    className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold border transition ${
                      opt.active
                        ? "bg-primary text-primary-foreground border-primary shadow-sm"
                        : "bg-card border-border text-foreground hover:border-primary hover:text-primary"
                    }`}
                  >
                    {opt.label}
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Short Description */}
          <p className="text-muted-foreground text-sm sm:text-base leading-relaxed">
            {product.description}
          </p>

          {/* Key Features */}
          <ul className="space-y-2.5">
            {product.features.map((f, i) => (
              <li key={i} className="flex items-start gap-2.5 text-sm font-semibold text-foreground">
                <span className="w-5 h-5 rounded-full bg-success/15 text-success flex items-center justify-center mt-0.5 flex-shrink-0">
                  <Check size={12} strokeWidth={3} />
                </span>
                <span>{f}</span>
              </li>
            ))}
          </ul>

          {/* Quantity + Dual Purchase Actions */}
          <div className="pt-2 space-y-3">
            <div className="flex items-center gap-3">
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
                <span className="w-12 text-center font-extrabold text-base tabular-price">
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
              {quantity > 1 && (
                <span className="text-xs font-bold text-muted-foreground tabular-price">
                  الإجمالي: {formatPrice(product.price * quantity)}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleAddToCart}
                disabled={outOfStock}
                className={`min-h-[52px] rounded-xl font-bold text-base flex items-center justify-center gap-2 transition active:scale-[0.99] ${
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
                disabled={outOfStock}
                className="min-h-[52px] rounded-xl font-bold text-base bg-surface-dark hover:bg-surface-dark/90 text-white flex items-center justify-center gap-2 transition active:scale-[0.99] disabled:opacity-50"
              >
                <span>اطلب الآن فوراً</span>
                <ArrowLeft size={17} />
              </button>
            </div>

            <a
              href={whatsappProductUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[46px] rounded-xl border border-[#25D366]/40 bg-[#25D366]/10 hover:bg-[#25D366]/15 text-[#128C4A] font-bold text-sm flex items-center justify-center gap-2 transition"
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
              <div className="text-xs font-bold text-foreground">ضمان استبدال</div>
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
                  <span className="font-extrabold text-foreground text-left">{spec.value}</span>
                </div>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="shipping" className="mt-5 space-y-3 text-sm text-muted-foreground leading-relaxed">
            <div className="p-4 rounded-xl bg-background border border-border/70 flex items-start gap-3">
              <Truck size={20} className="text-primary mt-0.5 flex-shrink-0" />
              <div>
                <div className="font-extrabold text-foreground mb-1">مدة وتكلفة الشحن</div>
                <p>
                  القاهرة والجيزة خلال 24-48 ساعة عمل، وباقي محافظات مصر خلال 2-5 أيام عمل. الشحن{" "}
                  <strong className="text-success">مجاني تماماً</strong> للطلبات بقيمة{" "}
                  {STORE_CONFIG.freeShippingThreshold} ج.م فأكثر (و{STORE_CONFIG.standardShippingFee} ج.م للطلبات الأقل).
                </p>
              </div>
            </div>
            <div className="p-4 rounded-xl bg-background border border-border/70 flex items-start gap-3">
              <ShieldCheck size={20} className="text-primary mt-0.5 flex-shrink-0" />
              <div>
                <div className="font-extrabold text-foreground mb-1">الضمان والدفع عند الاستلام</div>
                <p>
                  جميع منتجات Mobile Magic أصلية وتخضع لفحص الجودة قبل الشحن مع ضمان استبدال حقيقي وإمكانية الدفع كاش عند الاستلام.
                </p>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </section>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="mt-14">
          <div className="flex items-end justify-between gap-4 mb-6">
            <div>
              <span className="text-xs font-extrabold text-primary uppercase tracking-wider">
                قد يعجبك أيضاً
              </span>
              <h2 className="text-2xl font-black text-foreground mt-1">منتجات مقترحة لك</h2>
            </div>
            <Link
              to={`/shop?category=${product.category}`}
              className="inline-flex items-center gap-1 text-sm font-bold text-primary hover:underline"
            >
              <span>المزيد في {categoryName}</span>
              <ArrowLeft size={15} />
            </Link>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
            {relatedProducts.map((rel) => (
              <ProductCard key={rel.id} product={rel} />
            ))}
          </div>
        </section>
      )}

      {/* Mobile Sticky Bottom Buy Bar (clear above BottomNav h-16) */}
      <div className="md:hidden fixed bottom-16 left-0 right-0 bg-card/95 backdrop-blur-md px-3.5 py-2.5 border-t border-border shadow-[0_-6px_20px_rgba(15,23,42,0.08)] z-30 flex items-center gap-2.5">
        <div className="flex-shrink-0">
          <div className="text-[10px] text-muted-foreground font-semibold">الإجمالي</div>
          <div className="font-black text-primary text-base leading-tight tabular-price">
            {formatPrice(product.price * quantity)}
          </div>
        </div>
        <button
          type="button"
          onClick={handleAddToCart}
          disabled={outOfStock}
          className="flex-1 min-h-[44px] rounded-xl bg-primary/10 text-primary font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5"
        >
          <ShoppingBag size={16} />
          <span>{added ? "تمت الإضافة" : "أضف للسلة"}</span>
        </button>
        <button
          type="button"
          onClick={handleBuyNow}
          disabled={outOfStock}
          className="flex-1 min-h-[44px] rounded-xl bg-primary text-primary-foreground font-extrabold text-xs sm:text-sm shadow-float flex items-center justify-center gap-1"
        >
          <span>اطلب الآن</span>
          <ArrowLeft size={15} />
        </button>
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
              src={allImages[selectedImage]}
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
