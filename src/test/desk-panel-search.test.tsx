import { describe, expect, it, vi, beforeEach } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { DeskProduct } from "@/lib/desk-api";

/**
 * The incident this guards: an editor typed a full SKU, but the answer for the
 * few characters they had typed first arrived later and replaced the list, so
 * the row on screen was a neighbour. These tests drive the real panel and check
 * what is on screen, not what the network did.
 */

const rows = vi.hoisted(() => ({
  neighbours: Array.from({ length: 12 }, (_, i) => `M002ASK1${String(i).padStart(2, "0")}`),
}));

function product(sku: string): DeskProduct {
  return {
    sku,
    name_ar: `منتج ${sku}`,
    brand: "Apple",
    product_type: "جراب",
    category_slug: "mobile-cases",
    stock: 5,
    price_egp: 100,
    image_url: "",
  } as DeskProduct;
}

const searchMock = vi.hoisted(() => vi.fn());
const slow = vi.hoisted(() => {
  const state: { resolve?: (value: unknown) => void } = {};
  return state;
});

vi.mock("@/lib/desk-api", () => ({
  DeskError: class extends Error {},
  searchDeskProducts: searchMock,
  fetchDeskGaps: vi.fn(async () => ({ total: 0, no_image: 0, no_brand: 0, no_compat: 0, no_desc: 0, price_le_1: 0 })),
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

describe("the desk product search box", () => {
  beforeEach(() => {
    searchMock.mockReset();
  });

  it("leaves exactly the searched SKU on screen when an earlier answer arrives late", async () => {
    searchMock.mockImplementation((term: string) => {
      if (term === "M002ASK100") return Promise.resolve([product("M002ASK100")]);
      return new Promise((resolve) => {
        slow.resolve = resolve;
      });
    });

    render(<ProductsPanel summary={null} onChanged={() => {}} />);
    const input = screen.getByPlaceholderText("ابحث بالاسم أو الكود أو الماركة");

    fireEvent.change(input, { target: { value: "M002ASK" } });
    await waitFor(() => expect(searchMock).toHaveBeenCalledWith("M002ASK", null));

    fireEvent.change(input, { target: { value: "M002ASK100" } });
    await waitFor(() => expect(searchMock).toHaveBeenCalledWith("M002ASK100", null));

    await waitFor(() => expect(screen.getByText("منتج M002ASK100")).toBeTruthy());

    // The abandoned search finally answers with a page of neighbours.
    await act(async () => {
      slow.resolve?.(rows.neighbours.map(product));
      await Promise.resolve();
    });

    expect(screen.getAllByText(/منتج M002ASK1/)).toHaveLength(1);
    expect(screen.getByText("منتج M002ASK100")).toBeTruthy();
  });

  it("shows the exact SKU when Enter is pressed before the debounce elapses", async () => {
    searchMock.mockImplementation(async (term: string) =>
      term === "M002ASK100" ? [product("M002ASK100")] : rows.neighbours.map(product),
    );

    render(<ProductsPanel summary={null} onChanged={() => {}} />);
    const input = screen.getByPlaceholderText("ابحث بالاسم أو الكود أو الماركة");

    fireEvent.change(input, { target: { value: "M002ASK100" } });
    fireEvent.keyDown(input, { key: "Enter" });

    // No waiting: pressing Enter has to search now, not when the debounce fires.
    expect(searchMock).toHaveBeenCalledWith("M002ASK100", null);
    await waitFor(() => expect(screen.getByText("منتج M002ASK100")).toBeTruthy());
  });
});
