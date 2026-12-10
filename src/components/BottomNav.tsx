import { Link, useLocation } from "react-router-dom";
import { Home, Store, Flame, Heart, ShoppingBag } from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { useWishlist } from "@/contexts/WishlistContext";

const BottomNav = () => {
  const location = useLocation();
  const { totalItems, openCart } = useCart();
  const { wishlistCount } = useWishlist();

  const params = new URLSearchParams(location.search);
  const isHome = location.pathname === "/";
  const isDeals =
    location.pathname === "/shop" &&
    (params.get("deals") === "true" || params.get("flash") === "true");
  const isWishlist = location.pathname === "/shop" && params.get("wishlist") === "true";
  const isShop = location.pathname === "/shop" && !isDeals && !isWishlist;
  const isCheckout = location.pathname === "/checkout";

  return (
    <nav
      aria-label="التنقل السريع للموبايل"
      className="md:hidden fixed bottom-0 left-0 right-0 bg-card/95 backdrop-blur-md border-t border-border z-40 shadow-[0_-6px_24px_rgba(15,23,42,0.08)]"
    >
      <div className="grid grid-cols-5 items-center h-16 px-1">
        <Link
          to="/"
          className={`flex flex-col items-center justify-center gap-1 text-[11px] font-bold h-full transition ${
            isHome ? "text-primary" : "text-muted-foreground"
          }`}
        >
          <Home size={20} strokeWidth={isHome ? 2.4 : 2} />
          <span>الرئيسية</span>
        </Link>

        <Link
          to="/shop"
          className={`flex flex-col items-center justify-center gap-1 text-[11px] font-bold h-full transition ${
            isShop ? "text-primary" : "text-muted-foreground"
          }`}
        >
          <Store size={20} strokeWidth={isShop ? 2.4 : 2} />
          <span>المتجر</span>
        </Link>

        <Link
          to="/shop?deals=true"
          className={`flex flex-col items-center justify-center gap-1 text-[11px] font-bold h-full transition ${
            isDeals ? "text-destructive" : "text-muted-foreground"
          }`}
        >
          <Flame size={20} strokeWidth={isDeals ? 2.4 : 2} />
          <span>العروض</span>
        </Link>

        <Link
          to="/shop?wishlist=true"
          className={`flex flex-col items-center justify-center gap-1 text-[11px] font-bold h-full transition relative ${
            isWishlist ? "text-primary" : "text-muted-foreground"
          }`}
        >
          <div className="relative">
            <Heart size={20} strokeWidth={isWishlist ? 2.4 : 2} />
            {wishlistCount > 0 && (
              <span className="absolute -top-1.5 -left-2.5 min-w-[16px] h-4 px-1 bg-primary text-primary-foreground text-[9px] font-extrabold rounded-full flex items-center justify-center tabular-price">
                {wishlistCount}
              </span>
            )}
          </div>
          <span>المفضلة</span>
        </Link>

        <button
          type="button"
          onClick={openCart}
          className={`flex flex-col items-center justify-center gap-1 text-[11px] font-bold h-full transition relative ${
            isCheckout ? "text-primary" : "text-muted-foreground"
          }`}
        >
          <div className="relative">
            <ShoppingBag size={20} strokeWidth={isCheckout ? 2.4 : 2} />
            {totalItems > 0 && (
              <span className="absolute -top-1.5 -left-2.5 min-w-[16px] h-4 px-1 bg-destructive text-destructive-foreground text-[9px] font-extrabold rounded-full flex items-center justify-center tabular-price">
                {totalItems}
              </span>
            )}
          </div>
          <span>السلة</span>
        </button>
      </div>
    </nav>
  );
};

export default BottomNav;
