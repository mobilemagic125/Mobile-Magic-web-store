import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { products, categories } from "@/data/products";
import {
  normalizeSearchText,
  filterAndSortProducts,
  getProductVariants,
  getRelatedProducts,
  getProductSpecs,
  calculateShipping,
  isValidEgyptPhone,
  getTopDeals,
  getBestSellers,
  getAllBrands,
} from "@/lib/catalog";
import { CartProvider, useCart } from "@/contexts/CartContext";
import { WishlistProvider } from "@/contexts/WishlistContext";
import Shop from "@/pages/Shop";
import ProductPage from "@/pages/ProductPage";
import Checkout from "@/pages/Checkout";

describe("Catalog search, filtering, and business logic", () => {
  it("normalizes Arabic hamza/aleph and English casing for search", () => {
    expect(normalizeSearchText("أيفون 15")).toBe("ايفون 15");
    expect(normalizeSearchText("إسكرينة حماية")).toBe("اسكرينه حمايه");
    expect(normalizeSearchText("iPhone MagSafe")).toBe("iphone magsafe");
  });

  it("matches English brand and device terms case-insensitively", () => {
    const iphoneMatches = filterAndSortProducts(products, { searchQuery: "iphone" });
    expect(iphoneMatches.length).toBeGreaterThan(10);

    const arabicIphoneMatches = filterAndSortProducts(products, { searchQuery: "ايفون" });
    expect(arabicIphoneMatches.length).toBeGreaterThan(0);

    const litoMatches = filterAndSortProducts(products, { searchQuery: "lito" });
    expect(litoMatches.length).toBeGreaterThan(15);
  });

  it("filters deals correctly and sorts by price & best selling", () => {
    const deals = filterAndSortProducts(products, { dealsOnly: true });
    expect(deals.length).toBeGreaterThan(0);
    expect(deals.every((p) => p.discount >= 25)).toBe(true);

    const asc = filterAndSortProducts(products, { sortBy: "price-asc" });
    for (let i = 1; i < asc.length; i++) {
      expect(asc[i].price).toBeGreaterThanOrEqual(asc[i - 1].price);
    }

    const best = filterAndSortProducts(products, { sortBy: "best-selling" });
    for (let i = 1; i < best.length; i++) {
      expect(best[i].sold).toBeLessThanOrEqual(best[i - 1].sold);
    }
  });

  it("has deterministic ratings and exposes all brands", () => {
    expect(products.length).toBe(80);
    expect(categories.length).toBe(9);
    expect(products.every((p) => p.rating >= 4 && p.rating <= 5)).toBe(true);
    expect(getAllBrands().length).toBeGreaterThanOrEqual(14);
  });

  it("groups genuine sibling variants across catalog product families", () => {
    const sandisk = products.find((p) => p.id === "sandisk-32gb")!;
    const variants = getProductVariants(sandisk);
    expect(variants).not.toBeNull();
    expect(variants!.options.length).toBe(3);
    expect(variants!.options.some((o) => o.id === "sandisk-32gb" && o.active)).toBe(true);

    const charger = products.find((p) => p.id === "lito-lc22-45w")!;
    const chargerVariants = getProductVariants(charger);
    expect(chargerVariants!.options.length).toBe(4);
  });

  it("returns related products excluding current product and extracts factual specs", () => {
    const joyroom = products.find((p) => p.id === "joyroom-pb-10000")!;
    const related = getRelatedProducts(joyroom, 4);
    expect(related.length).toBe(4);
    expect(related.some((r) => r.id === joyroom.id)).toBe(false);

    const specs = getProductSpecs(joyroom);
    expect(specs.some((s) => s.label === "قدرة الشحن" && s.value.includes("22.5"))).toBe(true);
    expect(specs.some((s) => s.label === "السعة" && s.value.includes("10000"))).toBe(true);
  });

  it("calculates free shipping threshold accurately", () => {
    expect(calculateShipping(300)).toEqual({
      isFree: false,
      cost: 50,
      remainingForFree: 200,
      progressPercent: 60,
    });
    expect(calculateShipping(500)).toEqual({
      isFree: true,
      cost: 0,
      remainingForFree: 0,
      progressPercent: 100,
    });
  });

  it("validates Egyptian mobile phone numbers accurately", () => {
    expect(isValidEgyptPhone("01001266115")).toBe(true);
    expect(isValidEgyptPhone("011 2345 6789")).toBe(true);
    expect(isValidEgyptPhone("+201234567890")).toBe(true);
    expect(isValidEgyptPhone("01555555555")).toBe(true);
    expect(isValidEgyptPhone("01312345678")).toBe(false);
    expect(isValidEgyptPhone("12345")).toBe(false);
  });

  it("keeps homepage Top Deals and Best Sellers free of duplicates", () => {
    const deals = getTopDeals(4);
    const best = getBestSellers(8, deals.map((d) => d.id));
    const dealIds = new Set(deals.map((d) => d.id));
    expect(best.every((b) => !dealIds.has(b.id))).toBe(true);
  });
});

describe("Cart, Shop, ProductPage, and Checkout UI flows", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("clamps cart item quantities to available stock and calculates totals & savings", () => {
    const joyroom = products.find((p) => p.id === "joyroom-pb-10000")!; // stock = 3, price = 650, original = 850
    const TestHarness = () => {
      const { addToCart, totalItems, totalPrice, totalSavings } = useCart();
      return (
        <div>
          <button onClick={() => addToCart(joyroom, 10)}>add</button>
          <span data-testid="items">{totalItems}</span>
          <span data-testid="price">{totalPrice}</span>
          <span data-testid="savings">{totalSavings}</span>
        </div>
      );
    };

    render(
      <CartProvider>
        <TestHarness />
      </CartProvider>,
    );

    fireEvent.click(screen.getByText("add"));
    expect(screen.getByTestId("items").textContent).toBe("3");
    expect(screen.getByTestId("price").textContent).toBe("1950");
    expect(screen.getByTestId("savings").textContent).toBe("600");
  });

  it("supports legacy ?flash=true URL param on Shop page", () => {
    render(
      <WishlistProvider>
        <CartProvider>
          <MemoryRouter initialEntries={["/shop?flash=true"]}>
            <Shop />
          </MemoryRouter>
        </CartProvider>
      </WishlistProvider>,
    );

    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("عروض وخصومات اليوم");
  });

  it("renders ProductPage with Add to Cart, variant options, and related products", () => {
    render(
      <WishlistProvider>
        <CartProvider>
          <MemoryRouter initialEntries={["/product/sandisk-32gb"]}>
            <Routes>
              <Route path="/product/:id" element={<ProductPage />} />
            </Routes>
          </MemoryRouter>
        </CartProvider>
      </WishlistProvider>,
    );

    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("SanDisk");
    expect(screen.getByText("16 جيجا")).toBeInTheDocument();
    expect(screen.getByText("64 جيجا")).toBeInTheDocument();
    expect(screen.getByText("منتجات مقترحة لك")).toBeInTheDocument();
    expect(screen.getAllByText("أضف إلى السلة").length).toBeGreaterThan(0);
  });

  it("validates Checkout phone and creates confirmation with order reference", () => {
    localStorage.setItem(
      "mm-cart",
      JSON.stringify([{ id: "joyroom-pb-10000", quantity: 1 }]),
    );

    render(
      <WishlistProvider>
        <CartProvider>
          <MemoryRouter initialEntries={["/checkout"]}>
            <Checkout />
          </MemoryRouter>
        </CartProvider>
      </WishlistProvider>,
    );

    // Submitting empty form shows validation error
    fireEvent.click(screen.getByRole("button", { name: /تأكيد الطلب الآن/ }));
    expect(screen.getByText(/يرجى كتابة الاسم بالكامل/)).toBeInTheDocument();

    // Fill valid Egyptian order details
    fireEvent.change(screen.getByLabelText(/الاسم بالكامل/), { target: { value: "أحمد محمود" } });
    fireEvent.change(screen.getByLabelText(/رقم الموبايل/), { target: { value: "01001266115" } });
    fireEvent.change(screen.getByLabelText(/المحافظة/), { target: { value: "cairo" } });
    fireEvent.change(screen.getByLabelText(/العنوان بالتفصيل/), {
      target: { value: "شارع التحرير عمارة 12 الدور الثالث" },
    });

    fireEvent.click(screen.getByRole("button", { name: /تأكيد الطلب الآن/ }));
    expect(screen.getByText("تم تسجيل طلبك بنجاح!")).toBeInTheDocument();
    expect(screen.getByText(/رقم الطلب: MM-/)).toBeInTheDocument();
  });
});
