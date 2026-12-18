import { describe, expect, it, vi, beforeEach } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { DeskProduct } from "@/lib/desk-api";

/**
 * The incident this guards: the owner's admin left open on the products tab was
 * calling search_products_admin about twice a second with nobody typing, and
 * Supabase logged ~60 calls a minute from a single open panel.
 *
 * The cause was the panel handing useProductSearch an inline error formatter, so
 * `run` was new on every render, the debounce effect depended on `run`, and
 * every answer re-rendered the panel into another search. The panel must search
 * once when it opens and then stay quiet until the term changes.
 */

const searchMock = vi.hoisted(() => vi.fn());
const gapsMock = vi.hoisted(() => vi.fn());

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock("@/lib/desk-api", () => ({
  DeskError: class extends Error {},
  searchDeskProducts: searchMock,
  fetchDeskGaps: gapsMock,
  saveProductStock: vi.fn(),
  fetchProductImages: vi.fn(async () => []),
  fetchProductChanges: vi.fn(async () => []),
  saveProductDetails: vi.fn(),
  setProductVisibility: vi.fn(),
  deleteProduct: vi.fn(),
  addProductImagesBySku: vi.fn(),
  deleteProductImage: vi.fn(),
  saveProductImageOrder: vi.fn(),
  setProductCover: vi.fn(),
  uploadGalleryImage: vi.fn(),
  uploadProductImage: vi.fn(),
  formatWhen: () => "",
}));

vi.mock("@/components/admin/NewProductPanel", () => ({ default: () => null }));

import ProductsPanel from "@/components/admin/ProductsPanel";

const dadu = {
  sku: "M002DADU1",
  name_ar: "جراب DADU",
  brand: "DADU",
  product_type: "جراب",
  category_slug: "mobile-cases",
  stock: 4,
  price_egp: 250,
  image_url: "",
  description_ar: "جراب محفظة",
  is_active: true,
} as unknown as DeskProduct;

const quiet = (ms: number) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });

describe("the desk's product list", () => {
  beforeEach(() => {
    searchMock.mockReset();
    searchMock.mockResolvedValue([dadu]);
    gapsMock.mockReset();
    gapsMock.mockResolvedValue({
      total: 2314,
      no_image: 473,
      no_brand: 228,
      no_compat: 538,
      no_desc: 0,
      price_le_1: 0,
    });
  });

  it("searches once when it opens and then makes no further calls on its own", async () => {
    render(<ProductsPanel summary={null} onChanged={() => {}} />);

    await waitFor(() => expect(searchMock).toHaveBeenCalledTimes(1));
    await quiet(1200);

    expect(searchMock).toHaveBeenCalledTimes(1);
    expect(searchMock).toHaveBeenCalledWith("", null);
  });

  it("shows how many rows are missing each thing, and narrows the list to them", async () => {
    render(<ProductsPanel summary={null} onChanged={() => {}} />);
    await waitFor(() => expect(gapsMock).toHaveBeenCalled());

    expect(await screen.findByText("بدون صورة")).toBeTruthy();
    expect(screen.getByText("473")).toBeTruthy();
    expect(screen.getByText("228")).toBeTruthy();

    fireEvent.click(screen.getByText("بدون ماركة"));
    await waitFor(() => expect(searchMock).toHaveBeenCalledWith("", "no_brand"));

    fireEvent.click(screen.getByText("كل المنتجات"));
    await waitFor(() => expect(searchMock).toHaveBeenCalledWith("", null));
  });

  it("still searches for what is typed, and shows the answer", async () => {
    render(<ProductsPanel summary={null} onChanged={() => {}} />);
    await waitFor(() => expect(searchMock).toHaveBeenCalledTimes(1));

    const box = screen.getByPlaceholderText("ابحث بالاسم أو الكود أو الماركة");
    fireEvent.change(box, { target: { value: "M002DADU1" } });

    await waitFor(() => expect(searchMock).toHaveBeenCalledWith("M002DADU1", null));
    expect(await screen.findByText("جراب DADU")).toBeTruthy();

    await quiet(1200);
    const calls = searchMock.mock.calls.map((call) => call[0]);
    expect(calls.filter((term) => term === "M002DADU1").length).toBeLessThanOrEqual(2);
  });
});
