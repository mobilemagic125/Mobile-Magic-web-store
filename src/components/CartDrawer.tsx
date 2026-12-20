import { Link, useNavigate } from "react-router-dom";
import { ShoppingBag, Trash2, Minus, Plus, Truck, ArrowLeft, Sparkles } from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { formatPrice } from "@/lib/catalog";
import ProductName from "@/components/ProductName";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import ProductImage from "@/components/ProductImage";

const CartDrawer = () => {
  const {
    items,
    totalItems,
    totalPrice,
    totalSavings,
    updateQuantity,
    removeFromCart,
    isCartOpen,
    setCartOpen,
    closeCart,
  } = useCart();
  const navigate = useNavigate();


  const handleCheckout = () => {
    closeCart();
    navigate("/checkout");
  };

  return (
    <Sheet open={isCartOpen} onOpenChange={setCartOpen}>
      <SheetContent
        side="left"
        className="w-full sm:max-w-md p-0 flex flex-col bg-card border-r border-border"
        dir="rtl"
      >
        <SheetHeader className="px-5 py-4 border-b border-border text-right">
          <div className="flex items-center justify-between pl-8">
            <SheetTitle className="flex items-center gap-2.5 text-lg font-bold text-foreground">
              <span className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                <ShoppingBag size={18} />
              </span>
              <span>سلة المشتريات</span>
              {totalItems > 0 && (
                <span className="text-xs font-bold bg-primary text-primary-foreground px-2 py-0.5 rounded-full tabular-price">
                  {totalItems}
                </span>
              )}
            </SheetTitle>
          </div>
          <SheetDescription className="sr-only">
            عرض وتعديل المنتجات المضافة إلى سلة التسوق الخاصة بك
          </SheetDescription>
        </SheetHeader>

        {/* The shipping price depends on the governorate, so the cart shows the
            goods only and says where the fee comes from. */}
        {items.length > 0 && (
          <div className="px-5 py-3 bg-background border-b border-border">
            <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground">
              <Truck size={15} className="flex-shrink-0 text-primary" />
              <span>الشحن بيتحدد حسب المحافظة في صفحة إتمام الطلب</span>
            </div>
          </div>
        )}

        {/* Cart Items */}
        {items.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <div className="w-20 h-20 rounded-2xl bg-muted flex items-center justify-center text-muted-foreground mb-5">
              <ShoppingBag size={34} />
            </div>
            <h3 className="text-lg font-bold text-foreground mb-1.5">سلتك فاضية حالياً</h3>
            <p className="text-sm text-muted-foreground max-w-xs mb-6 leading-relaxed">
              تصفح إكسسوارات الموبايل الأصلية من جرابات وشواحن وسماعات بأفضل الأسعار في مصر.
            </p>
            <Link
              to="/shop"
              onClick={closeCart}
              className="inline-flex items-center gap-2 bg-primary hover:bg-primary-dark text-primary-foreground font-bold px-7 py-3 rounded-xl shadow-float transition"
            >
              <span>تصفح المتجر</span>
              <ArrowLeft size={16} />
            </Link>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-5 py-4 divide-y divide-border/70">
              {items.map(({ product, quantity }) => (
                <div key={product.id} className="py-3.5 first:pt-0 flex gap-3.5 items-start">
                  <Link
                    to={`/product/${product.id}`}
                    onClick={closeCart}
                    className="w-20 h-20 rounded-xl bg-white border border-border p-2 flex-shrink-0 flex items-center justify-center hover:border-primary transition"
                  >
                    <ProductImage
                      src={product.image}
                      alt={product.name}
                      className="w-full h-full object-contain"
                      sizes="80px"
                      loading="lazy"
                    />
                  </Link>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        to={`/product/${product.id}`}
                        onClick={closeCart}
                        className="text-sm font-bold text-foreground hover:text-primary transition leading-snug"
                      >
                        <ProductName name={product.name} lines={2} />
                      </Link>
                      <button
                        type="button"
                        onClick={() => removeFromCart(product.id)}
                        aria-label={`إزالة ${product.name}`}
                        className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition flex-shrink-0"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5">{product.brand}</div>

                    <div className="flex items-center justify-between mt-3">
                      <div className="inline-flex items-center border border-border rounded-lg bg-background">
                        <button
                          type="button"
                          onClick={() => updateQuantity(product.id, quantity - 1)}
                          aria-label="تقليل الكمية"
                          className="w-8 h-8 flex items-center justify-center text-foreground hover:bg-muted rounded-r-lg transition"
                        >
                          <Minus size={13} />
                        </button>
                        <span className="w-8 text-center text-sm font-bold tabular-price">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(product.id, quantity + 1)}
                          disabled={quantity >= product.stock}
                          aria-label="زيادة الكمية"
                          className="w-8 h-8 flex items-center justify-center text-foreground hover:bg-muted rounded-l-lg transition disabled:opacity-40"
                        >
                          <Plus size={13} />
                        </button>
                      </div>

                      <div className="text-left">
                        <div className="font-bold text-sm text-price tabular-price">
                          {formatPrice(product.price * quantity)}
                        </div>
                        {product.originalPrice > product.price && (
                          <div className="text-[11px] text-muted-foreground line-through tabular-price">
                            {formatPrice(product.originalPrice * quantity)}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Footer Totals */}
            <div className="border-t border-border p-5 bg-background/70 space-y-3">
              {totalSavings > 0 && (
                <div className="flex items-center justify-between text-xs font-bold bg-success/10 text-success px-3 py-2 rounded-lg">
                  <span className="flex items-center gap-1.5">
                    <Sparkles size={14} /> إجمالي التوفير في سلتك
                  </span>
                  <span className="tabular-price">{formatPrice(totalSavings)}</span>
                </div>
              )}

              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between text-muted-foreground">
                  <span>المجموع الفرعي</span>
                  <span className="font-semibold text-foreground tabular-price">
                    {formatPrice(totalPrice)}
                  </span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>الشحن</span>
                  <span className="font-bold text-foreground">حسب المحافظة</span>
                </div>
                <div className="flex justify-between items-baseline pt-2 border-t border-border">
                  <span className="font-bold text-foreground">إجمالي المنتجات</span>
                  <span className="font-bold text-xl text-price tabular-price">
                    {formatPrice(totalPrice)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCheckout}
                className="w-full min-h-[48px] bg-primary hover:bg-primary-dark text-primary-foreground font-bold rounded-xl shadow-float transition flex items-center justify-center gap-2 text-base"
              >
                <span>إتمام الطلب الآن</span>
                <ArrowLeft size={18} />
              </button>
              <button
                type="button"
                onClick={closeCart}
                className="w-full py-2 text-xs font-semibold text-muted-foreground hover:text-primary transition"
              >
                متابعة التسوق
              </button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
};

export default CartDrawer;
