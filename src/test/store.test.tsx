import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Product, ProductQuery } from "@/types/catalog";

/**
 * The storefront reads every product from Supabase, so the tests replace the
 * data layer with fixtures. Mapping and formatting logic is tested directly.
 */

const fixtures = vi.hoisted(() => {
  const base = {
    brand: "",
    productType: "",
    image: "/placeholder.svg",
    images: ["/placeholder.svg"],
    description: "",
    compatibility: "",
    isActive: true,
  };
  return {
    products: [
      {
        ...base,
        id: "JOY-PB-10000",
        sku: "JOY-PB-10000",
        name: "باور بانك جويروم 10000 مللي أمبير",
        brand: "Joyroom",
        category: "powerbanks",
        productType: "باور بانك",
        price: 650,
        originalPrice: 850,
        discount: 24,
        description: "شحن سريع 22.5W يشحن موبايلك مرتين ونصف",
        compatibility: "كل الموبايلات",
        stock: 3,
      },
      {
        ...base,
        id: "SAN-32",
        sku: "SAN-32",
        name: "فلاشة SanDisk Ultra Dual Drive 32 جيجا",
        images: [
          "/placeholder.svg",
          "/placeholder.svg?photo=2",
          "/placeholder.svg?photo=3",
        ],
        brand: "SanDisk",
        category: "flashdrives",
        price: 320,
        originalPrice: 420,
        discount: 24,
        description: "مدخل مزدوج USB-C و USB-A",
        compatibility: "USB-C",
        stock: 10,
      },
      {
        ...base,
        id: "ANK-C1",
        sku: "ANK-C1",
        name: "كابل أنكر USB-C شحن سريع 60W",
        brand: "Anker",
        category: "cables",
        price: 180,
        originalPrice: 250,
        discount: 28,
        description: "كابل 1.8 متر",
        compatibility: "Type-C",
        stock: 0,
      },
    ],
  };
});

const ordersApi = vi.hoisted(() => ({ placeOrder: vi.fn() }));

vi.mock("@/lib/orders-api", () => ({
  createCheckoutToken: () => "test-checkout-token",
  placeOrder: ordersApi.placeOrder,
}));

vi.mock("@/lib/catalog-api", () => ({
  MAX_PAGE_SIZE: 48,
  // Carts repair their image URLs on load; the fixtures never move, so the
  // repair pass has nothing to say.
  fetchProductImagesBySku: vi.fn(async () => ({})),
  fetchProducts: vi.fn(async (query: ProductQuery) => {
    const term = (query.search ?? "").trim().toLowerCase();
    let items = fixtures.products as Product[];
    if (query.category) items = items.filter((p) => p.category === query.category);
    if (term) {
      items = items.filter((p) =>
        `${p.name} ${p.brand} ${p.compatibility}`.toLowerCase().includes(term),
      );
    }
    const start = query.page * query.pageSize;
    const pageItems = items.slice(start, start + query.pageSize);
    return {
      items: pageItems,
      total: items.length,
      hasMore: start + pageItems.length < items.length,
      page: query.page,
    };
  }),
  fetchProductBySku: vi.fn(async (sku: string) => {
    return (fixtures.products as Product[]).find((p) => p.sku === sku) ?? null;
  }),
  fetchCategories: vi.fn(async () => [
    { id: "powerbanks", name: "باور بانك", image: "/placeholder.svg", tagline: "", sortOrder: 1 },
    { id: "cables", name: "كابلات", image: "/placeholder.svg", tagline: "", sortOrder: 2 },
    { id: "flashdrives", name: "فلاشات", image: "/placeholder.svg", tagline: "", sortOrder: 3 },
  ]),
  fetchCategoryCounts: vi.fn(async () => ({ powerbanks: 1, cables: 1, flashdrives: 1 })),
  fetchTotalProductCount: vi.fn(async () => 3),
  fetchCompatibilityFacets: vi.fn(async () => ["iPhone 15 Pro", "Samsung A54 5G"]),
  fetchBrandFacets: vi.fn(async () => [
    { name: "Joyroom", count: 1 },
    { name: "SanDisk", count: 1 },
  ]),
  fetchTopDeals: vi.fn(async () => []),
  fetchCategoryMinPrices: vi.fn(async () => ({ powerbanks: 650 })),
  fetchRelatedProducts: vi.fn(async () => []),
  fetchSearchSuggestions: vi.fn(async () => []),
  fetchBestsellers: vi.fn(async () => ({
    basis: "picks" as const,
    items: [fixtures.products[0]],
  })),
  fetchNewArrivals: vi.fn(async () => ({
    basis: "newest" as const,
    items: [fixtures.products[1]],
  })),
}));

import {
  formatPrice,
  shippingForRate,
  getProductSpecs,
  isPurchasable,
  isValidEgyptPhone,
  normalizeSearchText,
} from "@/lib/catalog";
import { buildProductImages, mapProductRow, sanitizeSearchTerm } from "@/lib/catalog-mappers";
import { CartProvider, useCart } from "@/contexts/CartContext";
import { WishlistProvider } from "@/contexts/WishlistContext";
import Shop from "@/pages/Shop";
import Index from "@/pages/Index";
import ProductPage from "@/pages/ProductPage";
import Checkout from "@/pages/Checkout";

const renderWithProviders = (ui: React.ReactElement, route = "/") => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={client}>
      <WishlistProvider>
        <CartProvider>
          <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
        </CartProvider>
      </WishlistProvider>
    </QueryClientProvider>,
  );
};

describe("Catalog mapping from the database", () => {
  it("maps a products row into the storefront shape", () => {
    const product = mapProductRow({
      sku: "LITO-LP08",
      name_ar: "باور بانك LITO LP08",
      category_slug: "powerbanks",
      product_type: "باور بانك",
      brand: "LITO",
      price_egp: "1230.00",
      compare_price_egp: "1500.00",
      stock: "4",
      compatibility: ["iPhone 15", "Samsung S24"],
      description_ar: "سعة 10000 مللي أمبير MagSafe",
      image_url: null,
      is_active: true,
    });

    expect(product.sku).toBe("LITO-LP08");
    expect(product.id).toBe("LITO-LP08");
    expect(product.price).toBe(1230);
    expect(product.originalPrice).toBe(1500);
    expect(product.discount).toBe(18);
    expect(product.stock).toBe(4);
    expect(product.compatibility).toBe("iPhone 15، Samsung S24");
    expect(product.image).toBe("/placeholder.svg");
    expect(product).not.toHaveProperty("rating");
    expect(product).not.toHaveProperty("reviewCount");
    expect(product).not.toHaveProperty("sold");
  });

  it("keeps an unresolved zero price visible but not purchasable", () => {
    const product = mapProductRow({
      sku: "TMP-0001",
      name_ar: "سكرين حماية جيلاتين",
      category_slug: "screens",
      product_type: null,
      brand: null,
      price_egp: 0,
      compare_price_egp: null,
      stock: 12,
      compatibility: null,
      description_ar: null,
      image_url: null,
      is_active: true,
    });

    expect(product.price).toBe(0);
    expect(product.discount).toBe(0);
    expect(product.originalPrice).toBe(0);
    expect(isPurchasable(product)).toBe(false);
  });

  it("puts the cover first and the gallery in sort order, without duplicates", () => {
    const images = buildProductImages("https://cdn/cover.jpg", [
      { url: "https://cdn/3.jpg", sort_order: 3 },
      { url: "https://cdn/1.jpg", sort_order: 1 },
      { url: "https://cdn/cover.jpg", sort_order: 2 },
      { url: null, sort_order: 4 },
    ]);

    expect(images).toEqual(["https://cdn/cover.jpg", "https://cdn/1.jpg", "https://cdn/3.jpg"]);
  });

  it("leaves a single-image product exactly as it was", () => {
    const row = {
      sku: "SINGLE-1",
      name_ar: "منتج بصورة واحدة",
      category_slug: "cases",
      product_type: null,
      brand: null,
      price_egp: 100,
      compare_price_egp: null,
      stock: 5,
      compatibility: null,
      description_ar: null,
      image_url: "https://cdn/only.jpg",
      is_active: true,
    };

    const product = mapProductRow(row);
    expect(product.images).toEqual(["https://cdn/only.jpg"]);
    expect(product.image).toBe("https://cdn/only.jpg");

    const empty = mapProductRow({ ...row, image_url: null, product_images: [] });
    expect(empty.images).toEqual(["/placeholder.svg"]);
    expect(empty.image).toBe("/placeholder.svg");
  });

  it("strips PostgREST filter syntax out of the search term", () => {
    expect(sanitizeSearchTerm("جراب, (iphone) 100%")).toBe("جراب iphone 100");
    expect(sanitizeSearchTerm("  باور   بانك  ")).toBe("باور بانك");
    expect(sanitizeSearchTerm("a".repeat(120))).toHaveLength(60);
  });

  it("derives specs only from fields that exist on the record", () => {
    const product = fixtures.products[0] as Product;
    const specs = getProductSpecs(product, "باور بانك");
    const labels = specs.map((spec) => spec.label);

    expect(labels).toContain("كود المنتج");
    expect(labels).toContain("التوافق");
    expect(specs.find((spec) => spec.label === "قدرة الشحن")?.value).toContain("22.5");
    expect(specs.find((spec) => spec.label === "التوفر في المخزن")?.value).toContain("3");
  });

  it("keeps the shared text and pricing helpers working", () => {
    expect(normalizeSearchText("أيفون 15")).toBe("ايفون 15");
    expect(formatPrice(1230)).toBe("1,230 ج.م");
    // The fee is the owner's rate for the governorate, never a built-in number.
    expect(
      shippingForRate({ governorate_id: "cairo", fee_egp: 65, is_active: true }),
    ).toEqual({ status: "priced", cost: 65 });
    expect(
      shippingForRate({ governorate_id: "cairo", fee_egp: null, is_active: true }),
    ).toEqual({ status: "unpriced", cost: null });
    expect(
      shippingForRate({ governorate_id: "cairo", fee_egp: 65, is_active: false }),
    ).toEqual({ status: "unpriced", cost: null });
    expect(shippingForRate(undefined)).toEqual({ status: "unpriced", cost: null });
    expect(isValidEgyptPhone("01001266115")).toBe(true);
    expect(isValidEgyptPhone("01312345678")).toBe(false);
  });
});

describe("Storefront UI against the live data layer", () => {
  beforeEach(() => {
    ordersApi.placeOrder.mockReset();
    localStorage.clear();
    vi.clearAllMocks();
  });

  it("clamps cart quantities to available stock and calculates totals", () => {
    const joyroom = fixtures.products[0] as Product;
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

  it("renders the shop grid from the data layer with counts", async () => {
    renderWithProviders(
      <Routes>
        <Route path="/shop" element={<Shop />} />
      </Routes>,
      "/shop",
    );

    expect(
      await screen.findByText("باور بانك جويروم 10000 مللي أمبير"),
    ).toBeInTheDocument();
    expect(screen.getByText("فلاشة SanDisk Ultra Dual Drive 32 جيجا")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("جميع المنتجات");
  });

  it("offers «الأحدث» and asks the data layer for it", async () => {
    const { fetchProducts } = await import("@/lib/catalog-api");
    renderWithProviders(
      <Routes>
        <Route path="/shop" element={<Shop />} />
      </Routes>,
      "/shop?sort=newest",
    );

    await screen.findByText("باور بانك جويروم 10000 مللي أمبير");
    const select = screen.getByLabelText("ترتيب المنتجات") as HTMLSelectElement;
    expect([...select.options].map((option) => option.textContent)).toContain("الأحدث");
    expect(
      (fetchProducts as unknown as { mock: { calls: Array<[ProductQuery]> } }).mock.calls.some(
        ([query]) => query.sort === "newest",
      ),
    ).toBe(true);
  });

  it("filters the shop grid by search term through the query", async () => {
    renderWithProviders(
      <Routes>
        <Route path="/shop" element={<Shop />} />
      </Routes>,
      "/shop?q=SanDisk",
    );

    expect(
      await screen.findByText("فلاشة SanDisk Ultra Dual Drive 32 جيجا"),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.queryByText("باور بانك جويروم 10000 مللي أمبير"),
      ).not.toBeInTheDocument(),
    );
  });

  it("renders a product page with a deliberate empty review state", async () => {
    renderWithProviders(
      <Routes>
        <Route path="/product/:id" element={<ProductPage />} />
      </Routes>,
      "/product/SAN-32",
    );

    expect(
      await screen.findByRole("heading", { level: 1, name: /SanDisk/ }),
    ).toBeInTheDocument();
    expect(screen.getByText("متوافق مع")).toBeInTheDocument();
    expect(screen.getAllByText("USB-C").length).toBeGreaterThan(0);
    expect(screen.queryByText(/تم بيع/)).not.toBeInTheDocument();
    // Reviews are allowed, but nothing is invented for a product nobody
    // reviewed: the section says so instead of drawing hollow stars.
    expect(await screen.findByText("لسه مفيش تقييمات على المنتج ده")).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: /من 5 نجوم/ })).not.toBeInTheDocument();
    expect(screen.getAllByText("أضف إلى السلة").length).toBeGreaterThan(0);
  });

  it("shows a thumbnail strip only when a product has more than one image", async () => {
    const { unmount } = renderWithProviders(
      <Routes>
        <Route path="/product/:id" element={<ProductPage />} />
      </Routes>,
      "/product/SAN-32",
    );

    await screen.findByRole("heading", { level: 1, name: /SanDisk/ });
    const thumbs = screen.getAllByRole("button", { name: /عرض الصورة/ });
    expect(thumbs).toHaveLength(3);

    const mainImage = screen.getAllByRole("img", { name: /SanDisk/ })[0] as HTMLImageElement;
    expect(mainImage.getAttribute("src")).toBe("/placeholder.svg");

    fireEvent.click(thumbs[1]);
    expect(mainImage.getAttribute("src")).toBe("/placeholder.svg?photo=2");
    unmount();

    renderWithProviders(
      <Routes>
        <Route path="/product/:id" element={<ProductPage />} />
      </Routes>,
      "/product/ANK-C1",
    );

    await screen.findByRole("heading", { level: 1, name: /أنكر/ });
    expect(screen.queryAllByRole("button", { name: /عرض الصورة/ })).toHaveLength(0);
  });

  it("shows a not-found state for an unknown SKU", async () => {
    renderWithProviders(
      <Routes>
        <Route path="/product/:id" element={<ProductPage />} />
      </Routes>,
      "/product/DOES-NOT-EXIST",
    );

    expect(await screen.findByText("المنتج غير موجود")).toBeInTheDocument();
  });

  const fillCheckoutForm = () => {
    fireEvent.change(screen.getByLabelText(/الاسم بالكامل/), { target: { value: "أحمد محمود" } });
    fireEvent.change(screen.getByLabelText(/رقم الموبايل/), { target: { value: "01001266115" } });
    fireEvent.change(screen.getByLabelText(/المحافظة/), { target: { value: "cairo" } });
    fireEvent.change(screen.getByLabelText(/العنوان بالتفصيل/), {
      target: { value: "شارع التحرير عمارة 12 الدور الثالث" },
    });
  };

  it("validates checkout and shows the server order number after a recorded order", async () => {
    ordersApi.placeOrder.mockResolvedValue({
      status: "recorded",
      order: {
        ok: true,
        reference: "MM-777777",
        subtotal: 650,
        shipping: 0,
        total: 650,
        createdAt: null,
        duplicated: false,
      },
    });

    localStorage.setItem(
      "mm-cart",
      JSON.stringify([{ product: fixtures.products[0], quantity: 1 }]),
    );

    renderWithProviders(
      <Routes>
        <Route path="/checkout" element={<Checkout />} />
      </Routes>,
      "/checkout",
    );

    // Without a governorate the order cannot be confirmed at all: the shipping
    // price comes from that governorate's rate.
    const blocked = screen.getByRole("button", { name: /اختر المحافظة الأول/ });
    expect(blocked).toBeDisabled();

    fillCheckoutForm();
    fireEvent.click(screen.getByRole("button", { name: /تأكيد الطلب الآن/ }));

    expect(await screen.findByText("تم تسجيل طلبك بنجاح!")).toBeInTheDocument();
    expect(screen.getByText(/رقم الطلب: MM-777777/)).toBeInTheDocument();
    // The order went to the server once, with the cart lines only.
    expect(ordersApi.placeOrder).toHaveBeenCalledTimes(1);
    const [, items, token] = ordersApi.placeOrder.mock.calls[0];
    expect(items).toEqual([{ product: fixtures.products[0], quantity: 1 }]);
    expect(token).toBe("test-checkout-token");
  });

  it("still reaches WhatsApp when the server write fails, and says the order is not saved", async () => {
    ordersApi.placeOrder.mockResolvedValue({
      status: "failed",
      message: "تعذر الوصول للسيرفر.",
    });

    localStorage.setItem(
      "mm-cart",
      JSON.stringify([{ product: fixtures.products[0], quantity: 1 }]),
    );

    renderWithProviders(
      <Routes>
        <Route path="/checkout" element={<Checkout />} />
      </Routes>,
      "/checkout",
    );

    fillCheckoutForm();
    fireEvent.click(screen.getByRole("button", { name: /تأكيد الطلب الآن/ }));

    expect(await screen.findByText("طلبك جاهز، لكن لسه ما اتسجلش")).toBeInTheDocument();
    expect(screen.getByText("الطلب لم يُسجل في قاعدة بيانات المتجر")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /إعادة محاولة التسجيل/ })).toBeInTheDocument();

    const whatsapp = screen.getByRole("link", { name: /واتساب/ }) as HTMLAnchorElement;
    expect(decodeURIComponent(whatsapp.href)).toContain("طلب لم يُسجل في النظام");
    expect(decodeURIComponent(whatsapp.href)).toContain("TMP-");
  });

  it("keeps the customer on the form when the server rejects the cart", async () => {
    ordersApi.placeOrder.mockResolvedValue({
      status: "rejected",
      message: "في منتجات في سلتك اتغيرت (السعر أو الكمية المتاحة). راجع السلة وحاول تاني.",
    });

    localStorage.setItem(
      "mm-cart",
      JSON.stringify([{ product: fixtures.products[0], quantity: 1 }]),
    );

    renderWithProviders(
      <Routes>
        <Route path="/checkout" element={<Checkout />} />
      </Routes>,
      "/checkout",
    );

    fillCheckoutForm();
    fireEvent.click(screen.getByRole("button", { name: /تأكيد الطلب الآن/ }));

    expect(
      await screen.findByText(/في منتجات في سلتك اتغيرت/),
    ).toBeInTheDocument();
    expect(screen.queryByText("تم تسجيل طلبك بنجاح!")).not.toBeInTheDocument();
  });
});

describe("Home page products", () => {
  it("puts a product row above the collections instead of an empty shelf", async () => {
    renderWithProviders(
      <Routes>
        <Route path="/" element={<Index />} />
      </Routes>,
      "/",
    );

    // No sales yet: the row is labelled as a shop pick, not a bestseller.
    expect(await screen.findByText("مختارات المتجر")).toBeInTheDocument();
    expect(await screen.findByText("أحدث اللي وصل المتجر")).toBeInTheDocument();
    expect(await screen.findByText(fixtures.products[0].name)).toBeInTheDocument();
    expect(await screen.findByText(fixtures.products[1].name)).toBeInTheDocument();
  });
});
