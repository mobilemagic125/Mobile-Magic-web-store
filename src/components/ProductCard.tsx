import { Link } from "react-router-dom";
import { ShoppingBag, Check, Heart, Star } from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { useWishlist } from "@/contexts/WishlistContext";
import type { Product } from "@/types/catalog";
import { formatPrice, isPurchasable, productPath } from "@/lib/catalog";
import { useState } from "react";
import { toast } from "sonner";
import { countedNoun, PIECE_FORMS } from "@/lib/arabic";
import { brandContradictsName } from "@/lib/brand";
import ProductName from "@/components/ProductName";
import ProductImage from "@/components/ProductImage";
import { useProductRating } from "@/hooks/useReviews";
import { formatAverage } from "@/lib/reviews";

interface ProductCardProps {
  product: Product;
}

const ProductCard = ({ product }: ProductCardProps) => {
  const { addToCart, openCart } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const [added, setAdded] = useState(false);

  const wishlisted = isWishlisted(product.sku);
  // Nothing is drawn for a product nobody has reviewed yet.
  const rating = useProductRating(product.sku);
  const priceMissing = product.price <= 0;
  const outOfStock = !priceMissing && product.stock <= 0;
  const purchasable = isPurchasable(product);
  const lowStock = purchasable && product.stock <= 5;
  const savings = Math.max(0, product.originalPrice - product.price);
  const href = productPath(product);

  const handleAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!purchasable) return;
    const ok = addToCart(product, 1);
    if (!ok) {
      toast.info(`الحد الأقصى المتاح من هذا المنتج هو ${product.stock} قطع`);
      return;
    }
    setAdded(true);
    toast.success("تمت الإضافة إلى السلة", {
      description: product.name,
      action: {
        label: "عرض السلة",
        onClick: () => openCart(),
      },
    });
    setTimeout(() => setAdded(false), 1400);
  };

  const handleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const nowAdded = toggleWishlist(product);
    toast.success(nowAdded ? "تمت الإضافة إلى المفضلة" : "تمت الإزالة من المفضلة");
  };

  return (
    <article className="group bg-card border border-border/90 rounded-2xl overflow-hidden shadow-soft hover:shadow-card-hover hover:border-primary/30 hover:-translate-y-0.5 transition-all duration-300 flex flex-col h-full">
      {/* Studio Image Stage */}
      <div className="relative aspect-square bg-white p-4 sm:p-5 overflow-hidden border-b border-border/60">
        {/* Badges (Top Right in RTL) */}
        <div className="absolute top-2.5 right-2.5 z-10 flex flex-col gap-1.5 items-start">
          {product.discount > 0 && (
            <span
              dir="ltr"
              className="bg-price text-white text-[11px] font-bold px-2.5 py-0.5 rounded-lg shadow-sm tabular-price"
            >
              -{product.discount}%
            </span>
          )}
          {lowStock && (
            <span className="bg-warning/15 text-amber-800 border border-warning/30 text-[10px] font-bold px-2 py-0.5 rounded-md">
              باقي {countedNoun(product.stock, PIECE_FORMS)} فقط
            </span>
          )}
          {priceMissing && (
            <span className="bg-muted text-muted-foreground border border-border text-[10px] font-bold px-2 py-0.5 rounded-md">
              السعر قيد التحديث
            </span>
          )}
        </div>

        {/* Wishlist Toggle (Top Left in RTL) */}
        <button
          type="button"
          onClick={handleWishlist}
          aria-label={wishlisted ? "إزالة من المفضلة" : "إضافة إلى المفضلة"}
          aria-pressed={wishlisted}
          className={`absolute top-2.5 left-2.5 z-10 w-9 h-9 rounded-full flex items-center justify-center border transition shadow-sm ${
            wishlisted
              ? "bg-destructive/10 border-destructive/30 text-destructive"
              : "bg-white/90 border-border text-muted-foreground hover:text-destructive hover:border-destructive/30"
          }`}
        >
          <Heart size={16} className={wishlisted ? "fill-current" : ""} />
        </button>

        <Link
          to={href}
          className="w-full h-full flex items-center justify-center"
          tabIndex={-1}
        >
          <ProductImage
            src={product.image}
            alt={product.name}
            width={320}
            height={320}
            decoding="async"
            loading="lazy"
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 300px"
            className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-500 ease-out"
          />
        </Link>
      </div>

      {/* Product Body */}
      <div className="p-3.5 sm:p-4 flex flex-col flex-1">
        {product.brand && !brandContradictsName(product.name, product.brand) && (
          <div className="mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wide text-primary bg-primary/10 px-2 py-0.5 rounded-md truncate inline-block max-w-full">
              {product.brand}
            </span>
          </div>
        )}

        <Link to={href} className="block mb-3 flex-1">
          <h3 className="font-bold text-sm sm:text-[15px] text-foreground group-hover:text-primary transition">
            <ProductName name={product.name} lines={2} />
          </h3>
        </Link>

        {rating && rating.count > 0 && (
          <div className="flex items-center gap-1 mb-2.5 -mt-1" dir="ltr">
            <Star size={12} className="text-amber-400" fill="currentColor" strokeWidth={0} />
            <span className="text-[11px] font-bold text-foreground tabular-price">
              {formatAverage(rating.average)}
            </span>
            <span className="text-[11px] text-muted-foreground tabular-price">
              ({rating.count})
            </span>
          </div>
        )}

        {/* Price + Action */}
        <div className="pt-2.5 border-t border-border/60 flex items-end justify-between gap-2">
          <div className="min-w-0">
            {priceMissing ? (
              <div className="font-bold text-muted-foreground text-sm leading-tight">
                السعر قيد التحديث
              </div>
            ) : (
              <>
                <div className="font-bold text-price text-base sm:text-lg tabular-price">
                  {formatPrice(product.price)}
                </div>
                {savings > 0 && (
                  <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                    <span className="text-[11px] text-muted-foreground line-through tabular-price">
                      {formatPrice(product.originalPrice)}
                    </span>
                    <span className="text-[11px] font-bold text-price tabular-price">
                      وفر {formatPrice(savings)}
                    </span>
                  </div>
                )}
              </>
            )}
          </div>

          <button
            type="button"
            onClick={handleAdd}
            disabled={!purchasable}
            data-add-to-cart=""
            aria-label={`أضف ${product.name} إلى السلة`}
            className={`min-w-[40px] h-10 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition active:scale-95 flex-shrink-0 ${
              !purchasable
                ? "bg-muted text-muted-foreground cursor-not-allowed"
                : added
                  ? "bg-success text-success-foreground shadow-sm"
                  : "bg-primary text-primary-foreground hover:bg-primary-dark shadow-sm"
            }`}
          >
            {added ? (
              <>
                <Check size={15} />
                <span className="hidden sm:inline">تم</span>
              </>
            ) : (
              <>
                <ShoppingBag size={15} />
                <span className="hidden sm:inline">{outOfStock ? "نفد" : "أضف"}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
};

export default ProductCard;
