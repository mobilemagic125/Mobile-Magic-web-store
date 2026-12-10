import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from "react";
import type { Product } from "@/types/catalog";

interface WishlistContextType {
  wishlistIds: string[];
  wishlistProducts: Product[];
  wishlistCount: number;
  isWishlisted: (productId: string) => boolean;
  toggleWishlist: (product: Product) => boolean;
  clearWishlist: () => void;
}

const WISHLIST_STORAGE_KEY = "mm-wishlist";
const WishlistContext = createContext<WishlistContextType | undefined>(undefined);

function loadWishlist(): Product[] {
  try {
    const raw = localStorage.getItem(WISHLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    // Older wishlists stored bare id strings from the hardcoded catalog; those
    // SKUs are not in the database, so they are dropped.
    return parsed.filter(
      (entry): entry is Product =>
        Boolean(entry) &&
        typeof entry === "object" &&
        typeof (entry as Product).sku === "string" &&
        (entry as Product).sku.length > 0,
    );
  } catch {
    return [];
  }
}

export const WishlistProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<Product[]>(loadWishlist);

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore quota errors
    }
  }, [items]);

  const wishlistIds = useMemo(() => items.map((item) => item.sku), [items]);
  const idSet = useMemo(() => new Set(wishlistIds), [wishlistIds]);

  const isWishlisted = useCallback((productId: string) => idSet.has(productId), [idSet]);

  const toggleWishlist = useCallback((product: Product): boolean => {
    let added = false;
    setItems((prev) => {
      const exists = prev.some((item) => item.sku === product.sku);
      if (exists) {
        added = false;
        return prev.filter((item) => item.sku !== product.sku);
      }
      added = true;
      return [product, ...prev];
    });
    return added;
  }, []);

  const clearWishlist = useCallback(() => setItems([]), []);

  return (
    <WishlistContext.Provider
      value={{
        wishlistIds,
        wishlistProducts: items,
        wishlistCount: items.length,
        isWishlisted,
        toggleWishlist,
        clearWishlist,
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
};

export const useWishlist = () => {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error("useWishlist must be used within WishlistProvider");
  return ctx;
};
