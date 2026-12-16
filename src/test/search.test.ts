import { describe, it, expect } from "vitest";
import { buildTokenFilter, searchTokens } from "@/lib/search";

/**
 * The database does the real matching; these are the words the browser splits
 * a query into when it has to filter the catalog itself, so they have to stay
 * exactly the words the shop is allowed to put in a PostgREST filter.
 */
describe("search words", () => {
  it("splits a query into its words", () => {
    expect(searchTokens("جراب iphone 15")).toEqual(["جراب", "iphone", "15"]);
  });

  it("drops the words that only glue a query together", () => {
    expect(searchTokens("جراب في ايفون")).toEqual(["جراب", "ايفون"]);
    expect(searchTokens("case for iphone")).toEqual(["case", "iphone"]);
  });

  it("drops characters that would break a PostgREST filter", () => {
    expect(searchTokens("جراب, (iphone) *15*")).toEqual(["جراب", "iphone", "15"]);
    expect(searchTokens("جراب%_")).toEqual(["جراب"]);
  });

  it("returns nothing for a query of glue words only", () => {
    expect(searchTokens("في من على")).toEqual([]);
    expect(searchTokens("   ")).toEqual([]);
  });

  it("looks for a word in every searched column", () => {
    expect(buildTokenFilter("جراب", ["name_ar", "brand"])).toBe(
      "name_ar.ilike.%جراب%,brand.ilike.%جراب%",
    );
  });
});
