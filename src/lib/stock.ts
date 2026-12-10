/**
 * Stock levels as the shop owner thinks about them: finished, running out, fine.
 * Kept in one place so the desk, the shop grid and the product page agree.
 */
export const LOW_STOCK_THRESHOLD = 5;

export type StockLevel = "out" | "low" | "ok";

export function stockLevel(stock: number, threshold = LOW_STOCK_THRESHOLD): StockLevel {
  if (!Number.isFinite(stock) || stock <= 0) return "out";
  return stock <= threshold ? "low" : "ok";
}

export function stockLabel(stock: number): string {
  const level = stockLevel(stock);
  if (level === "out") return "خلص من المخزن";
  if (level === "low") return `باقي ${stock} فقط`;
  return `متوفر (${stock} قطعة)`;
}

/** A stock number the desk is willing to save: a whole number, never negative. */
export function parseStockInput(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d{1,6}$/.test(trimmed)) return null;
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isFinite(parsed) ? parsed : null;
}
