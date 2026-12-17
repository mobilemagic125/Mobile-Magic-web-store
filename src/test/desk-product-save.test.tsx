import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { DeskProduct } from "@/lib/desk-api";

/**
 * The incident this guards: one save from the product editor showed
 * «المنتج اتحدث» and «تعذر حفظ المنتج» at the same moment. The row had saved.
 * The failure came from the reload that runs after the write, not from the
 * write, and it was allowed to speak for the save. One save says one thing.
 */

const toastSuccess = vi.hoisted(() => vi.fn());
const toastError = vi.hoisted(() => vi.fn());
vi.mock("sonner", () => ({ toast: { success: toastSuccess, error: toastError } }));

const searchMock = vi.hoisted(() => vi.fn());
const saveMock = vi.hoisted(() => vi.fn());

vi.mock("@/lib/desk-api", () => ({
  DeskError: class extends Error {},
  searchDeskProducts: searchMock,
  saveProductStock: vi.fn(),
  fetchProductImages: vi.fn(async () => []),
  fetchProductChanges: vi.fn(async () => []),
  saveProductDetails: saveMock,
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
} as unknown as DeskProduct;

async function openEditorAndSave() {
  render(<ProductsPanel summary={null} onChanged={() => {}} />);
  const edit = await screen.findByRole("button", { name: /تعديل/ });
  fireEvent.click(edit);
  const sheet = document.querySelector(".fixed.inset-0") as HTMLElement;
  fireEvent.click(within(sheet).getByRole("button", { name: "حفظ" }));
}

describe("saving a product from the desk editor", () => {
  beforeEach(() => {
    toastSuccess.mockReset();
    toastError.mockReset();
    searchMock.mockReset();
    saveMock.mockReset();
    saveMock.mockResolvedValue(undefined);
  });

  it("says the product saved, once, and says nothing about failing", async () => {
    searchMock.mockResolvedValue([dadu]);

    await openEditorAndSave();

    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith("المنتج اتحدث."));
    expect(toastSuccess).toHaveBeenCalledTimes(1);
    expect(toastError).not.toHaveBeenCalled();
  });

  it("still says the product saved when the reload after it fails", async () => {
    let calls = 0;
    searchMock.mockImplementation(() => {
      calls += 1;
      return calls === 1 ? Promise.resolve([dadu]) : Promise.reject(new Error("offline"));
    });

    await openEditorAndSave();

    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith("المنتج اتحدث."));
    expect(toastError).not.toHaveBeenCalled();
    // The reload's own failure belongs to the list, and that is where it shows.
    expect(await screen.findByText("تعذر تحميل المنتجات.")).toBeTruthy();
  });
});
