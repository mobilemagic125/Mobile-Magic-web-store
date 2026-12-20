import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from "react";
import { isPurchasable } from "@/lib/catalog";
import { fetchProductImagesBySku } from "@/lib/catalog-api";
import type { Product } from "@/types/catalog";

export interface CartItem {
  product: Product;
  quantity: number;
}

interface StoredCartEntry {
  product: Product;
  quantity: number;
}

interface CartContextType {
  items: CartItem[];
  addToCart: (product: Product, quantity?: number) => boolean;
  removeFromCart: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  /**
   * Replaces the stored product snapshots with fresh rows from the catalog.
   * Used after the server refuses a cart because the price or the stock moved:
   * the cart then shows what the database says instead of the old snapshot.
   */
  refreshSnapshots: (products: Product[]) => void;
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

/**
 * The cart keeps a snapshot of each product so it survives a reload without
 * hitting the database. Prices and stock in a snapshot can age, so checkout
 * shows what the snapshot says and the shop re-reads live data on every visit.
 */
function sanitizeStoredProduct(value: unknown): Product | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Partial<Product>;
  if (!candidate.sku || typeof candidate.sku !== "string") return null;

  const price = Number(candidate.price);
  const originalPrice = Number(candidate.originalPrice);
  const stock = Number(candidate.stock);
  const image = typeof candidate.image === "string" ? candidate.image : "/placeholder.svg";
  const images = Array.isArray(candidate.images)
    ? candidate.images.filter((url): url is string => typeof url === "string" && url.length > 0)
    : [];

  return {
    id: candidate.sku,
    sku: candidate.sku,
    name: typeof candidate.name === "string" ? candidate.name : candidate.sku,
    brand: typeof candidate.brand === "string" ? candidate.brand : "",
    category: typeof candidate.category === "string" ? candidate.category : "",
    productType: typeof candidate.productType === "string" ? candidate.productType : "",
    price: Number.isFinite(price) ? price : 0,
    originalPrice: Number.isFinite(originalPrice) ? originalPrice : Number.isFinite(price) ? price : 0,
    discount: Number.isFinite(Number(candidate.discount)) ? Number(candidate.discount) : 0,
    image,
    images: images.length > 0 ? images : [image],
    description: typeof candidate.description === "string" ? candidate.description : "",
    compatibility: typeof candidate.compatibility === "string" ? candidate.compatibility : "",
    stock: Number.isFinite(stock) ? stock : 0,
    isActive: candidate.isActive !== false,
  };
}

function loadCartFromStorage(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const hydrated: CartItem[] = [];
    for (const entry of parsed) {
      // Older carts stored only { id, quantity } from the hardcoded catalog.
      // Those ids do not exist in the database, so they are dropped.
      const product = sanitizeStoredProduct(entry?.product);
      if (!product) continue;
      const qty = Number(entry?.quantity ?? 1);
      if (!Number.isFinite(qty) || qty <= 0) continue;
      const maxStock = Math.max(1, product.stock);
      hydrated.push({ product, quantity: Math.min(Math.max(1, Math.floor(qty)), maxStock) });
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
      const stored: StoredCartEntry[] = items.map((i) => ({
        product: i.product,
        quantity: i.quantity,
      }));
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(stored));
    } catch {
      // ignore storage quota errors
    }
  }, [items]);

  // A cart filled before an image moved still holds the old URL in its
  // snapshot. Re-read just the image for those SKUs once per load, and keep
  // the stored URL for anything the catalog no longer has.
  useEffect(() => {
    if (items.length === 0) return;
    let cancelled = false;
    fetchProductImagesBySku(items.map((item) => item.product.sku))
      .then((imagesBySku) => {
        if (cancelled) return;
        setItems((prev) =>
          prev.map((item) => {
            const fresh = imagesBySku[item.product.sku];
            if (!fresh || fresh.length === 0) return item;
            if (fresh[0] === item.product.image && fresh.length === item.product.images.length) {
              return item;
            }
            return { ...item, product: { ...item.product, image: fresh[0], images: fresh } };
          }),
        );
      })
      .catch(() => {
        // A cart that cannot reach the catalog keeps its snapshot.
      });
    return () => {
      cancelled = true;
    };
    // Deliberately once per mount: this is a repair pass, not a live sync.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const addToCart = useCallback((product: Product, quantity = 1): boolean => {
    if (!isPurchasable(product) || quantity <= 0) return false;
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

  const refreshSnapshots = useCallback((products: Product[]) => {
    const bySku = new Map(products.map((product) => [product.sku, product]));
    setItems((prev) =>
      prev.flatMap((item) => {
        const fresh = bySku.get(item.product.sku);
        if (!fresh) return [item];
        // A product that sold out or lost its price cannot stay in the cart.
        if (!isPurchasable(fresh)) return [];
        return [
          { product: fresh, quantity: Math.min(item.quantity, Math.max(1, fresh.stock)) },
        ];
      }),
    );
  }, []);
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
        refreshSnapshots,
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
