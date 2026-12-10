import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from "react";
import { products as catalogProducts, type Product } from "@/data/products";

interface WishlistContextType {
  wishlistIds: string[];
  wishlistProducts: Product[];
  wishlistCount: number;
  isWishlisted: (productId: string) => boolean;
  toggleWishlist: (productId: string) => boolean;
  clearWishlist: () => void;
}

const WISHLIST_STORAGE_KEY = "mm-wishlist";
const WishlistContext = createContext<WishlistContextType | undefined>(undefined);

const validIds = new Set(catalogProducts.map((p) => p.id));

function loadWishlist(): string[] {
  try {
    const raw = localStorage.getItem(WISHLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === "string" && validIds.has(id));
  } catch {
    return [];
  }
}

export const WishlistProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [wishlistIds, setWishlistIds] = useState<string[]>(loadWishlist);

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlistIds));
    } catch {
      // ignore quota errors
    }
  }, [wishlistIds]);

  const idSet = useMemo(() => new Set(wishlistIds), [wishlistIds]);

  const isWishlisted = useCallback((productId: string) => idSet.has(productId), [idSet]);

  const toggleWishlist = useCallback((productId: string): boolean => {
    let added = false;
    setWishlistIds((prev) => {
      if (prev.includes(productId)) {
        added = false;
        return prev.filter((id) => id !== productId);
      }
      added = true;
      return [productId, ...prev];
    });
    return added;
  }, []);

  const clearWishlist = useCallback(() => setWishlistIds([]), []);

  const wishlistProducts = useMemo(
    () => catalogProducts.filter((p) => idSet.has(p.id)),
    [idSet],
  );

  return (
    <WishlistContext.Provider
      value={{
        wishlistIds,
        wishlistProducts,
        wishlistCount: wishlistIds.length,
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
