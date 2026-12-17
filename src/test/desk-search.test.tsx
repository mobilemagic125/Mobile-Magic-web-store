import { describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useProductSearch } from "@/hooks/useProductSearch";

type Row = { sku: string };

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

const neighbourRows = (): Row[] =>
  Array.from({ length: 30 }, (_, i) => ({ sku: `M002ASK1${String(i).padStart(2, "0")}` }));

describe("useProductSearch", () => {
  it("keeps the answer for what is in the box now, even when an earlier search answers later", async () => {
    const slow = deferred<Row[]>();
    const exact = deferred<Row[]>();
    const search = vi.fn((term: string) => (term === "M002ASK100" ? exact.promise : slow.promise));

    const { result } = renderHook(() => useProductSearch<Row>(search, { delayMs: 0 }));

    act(() => result.current.setTerm("M002ASK"));
    await waitFor(() => expect(search).toHaveBeenCalledWith("M002ASK"));

    act(() => result.current.setTerm("M002ASK100"));
    await waitFor(() => expect(search).toHaveBeenCalledWith("M002ASK100"));

    await act(async () => {
      exact.resolve([{ sku: "M002ASK100" }]);
      await Promise.resolve();
    });
    await act(async () => {
      slow.resolve(neighbourRows());
      await Promise.resolve();
    });

    expect(result.current.rows).toEqual([{ sku: "M002ASK100" }]);
  });

  it("searches for the exact SKU as soon as Enter is pressed, without waiting for the debounce", async () => {
    const search = vi.fn(async (term: string) =>
      term === "M002ASK100" ? [{ sku: "M002ASK100" }] : neighbourRows(),
    );
    const { result } = renderHook(() => useProductSearch<Row>(search, { delayMs: 10_000 }));

    act(() => result.current.setTerm("M002ASK100"));
    act(() => result.current.runNow());

    await waitFor(() => expect(search).toHaveBeenCalledWith("M002ASK100"));
    await waitFor(() => expect(result.current.rows).toEqual([{ sku: "M002ASK100" }]));
  });

  it("shows the newest term's rows when two searches answer in order", async () => {
    const search = vi.fn(async (term: string) =>
      term === "M002ASK100" ? [{ sku: "M002ASK100" }] : neighbourRows(),
    );
    const { result } = renderHook(() => useProductSearch<Row>(search, { delayMs: 0 }));

    act(() => result.current.setTerm("M002ASK"));
    await waitFor(() => expect(result.current.rows.length).toBe(30));

    act(() => result.current.setTerm("M002ASK100"));
    await waitFor(() => expect(result.current.rows).toEqual([{ sku: "M002ASK100" }]));
  });

  it("clears the list and reports the failure when the search fails", async () => {
    const search = vi.fn(async () => {
      throw new Error("boom");
    });
    const { result } = renderHook(() =>
      useProductSearch<Row>(search, { delayMs: 0, formatError: () => "تعذر تحميل المنتجات." }),
    );

    act(() => result.current.setTerm("M002ASK100"));
    await waitFor(() => expect(result.current.error).toBe("تعذر تحميل المنتجات."));
    expect(result.current.rows).toEqual([]);
  });
});
