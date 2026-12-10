import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from "react";
import { products as catalogProducts, type Product } from "@/data/products";

export interface CartItem {
  product: Product;
  quantity: number;
}

interface StoredCartEntry {
  id: string;
  quantity: number;
}

interface CartContextType {
  items: CartItem[];
  addToCart: (product: Product, quantity?: number) => boolean;
  removeFromCart: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  totalItems: number;
  totalPrice: number;
  totalOriginalPrice: number;
  totalSavings: number;
  isCartOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  setCartOpen: (open: boolean) => void;
}

const CART_STORAGE_KEY = "mm-cart";
const CartContext = createContext<CartContextType | undefined>(undefined);

const productById = new Map(catalogProducts.map((p) => [p.id, p]));

function loadCartFromStorage(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const hydrated: CartItem[] = [];
    for (const entry of parsed) {
      const id: string | undefined = entry?.id ?? entry?.product?.id;
      const qty = Number(entry?.quantity ?? 1);
      if (!id || !Number.isFinite(qty) || qty <= 0) continue;
      const latest = productById.get(id) ?? entry?.product;
      if (!latest) continue;
      const clampedQty = Math.min(Math.max(1, Math.floor(qty)), Math.max(1, latest.stock));
      hydrated.push({ product: latest, quantity: clampedQty });
    }
    return hydrated;
  } catch {
    return [];
  }
}

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<CartItem[]>(loadCartFromStorage);
  const [isCartOpen, setIsCartOpen] = useState(false);

  useEffect(() => {
    try {
      const compact: StoredCartEntry[] = items.map((i) => ({
        id: i.product.id,
        quantity: i.quantity,
      }));
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(compact));
    } catch {
      // ignore storage quota errors
    }
  }, [items]);

  const addToCart = useCallback((product: Product, quantity = 1): boolean => {
    if (product.stock <= 0 || quantity <= 0) return false;
    let added = true;
    setItems((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      const maxStock = Math.max(1, product.stock);
      if (existing) {
        const nextQty = Math.min(maxStock, existing.quantity + quantity);
        if (nextQty === existing.quantity) {
          added = false;
          return prev;
        }
        return prev.map((i) =>
          i.product.id === product.id ? { product, quantity: nextQty } : i,
        );
      }
      return [...prev, { product, quantity: Math.min(maxStock, quantity) }];
    });
    return added;
  }, []);

  const removeFromCart = useCallback((productId: string) => {
    setItems((prev) => prev.filter((i) => i.product.id !== productId));
  }, []);

  const updateQuantity = useCallback((productId: string, quantity: number) => {
    if (quantity <= 0) {
      setItems((prev) => prev.filter((i) => i.product.id !== productId));
      return;
    }
    setItems((prev) =>
      prev.map((i) => {
        if (i.product.id !== productId) return i;
        const maxStock = Math.max(1, i.product.stock);
        return { ...i, quantity: Math.min(maxStock, Math.floor(quantity)) };
      }),
    );
  }, []);

  const clearCart = useCallback(() => setItems([]), []);
  const openCart = useCallback(() => setIsCartOpen(true), []);
  const closeCart = useCallback(() => setIsCartOpen(false), []);

  const { totalItems, totalPrice, totalOriginalPrice, totalSavings } = useMemo(() => {
    const count = items.reduce((sum, i) => sum + i.quantity, 0);
    const price = items.reduce((sum, i) => sum + i.product.price * i.quantity, 0);
    const original = items.reduce(
      (sum, i) => sum + Math.max(i.product.originalPrice, i.product.price) * i.quantity,
      0,
    );
    return {
      totalItems: count,
      totalPrice: price,
      totalOriginalPrice: original,
      totalSavings: Math.max(0, original - price),
    };
  }, [items]);

  return (
    <CartContext.Provider
      value={{
        items,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        totalItems,
        totalPrice,
        totalOriginalPrice,
        totalSavings,
        isCartOpen,
        openCart,
        closeCart,
        setCartOpen: setIsCartOpen,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
};
