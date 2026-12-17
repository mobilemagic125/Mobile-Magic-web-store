import { describe, expect, it } from "vitest";
import { countedNoun, PIECE_FORMS, SECTION_FORMS } from "@/lib/arabic";

describe("countedNoun", () => {
  it("uses the singular for one", () => {
    expect(countedNoun(1, PIECE_FORMS)).toBe("قطعة واحدة");
    expect(countedNoun(1, SECTION_FORMS)).toBe("قسم واحد");
  });

  it("uses the dual for two", () => {
    expect(countedNoun(2, PIECE_FORMS)).toBe("قطعتان");
    expect(countedNoun(2, SECTION_FORMS)).toBe("قسمان");
  });

  it("uses the plural from 3 to 10", () => {
    expect(countedNoun(3, PIECE_FORMS)).toBe("3 قطع");
    expect(countedNoun(10, SECTION_FORMS)).toBe("10 أقسام");
  });

  it("goes back to the singular from 11 up", () => {
    expect(countedNoun(11, PIECE_FORMS)).toBe("11 قطعة");
    expect(countedNoun(14, SECTION_FORMS)).toBe("14 قسم");
    expect(countedNoun(2314, PIECE_FORMS)).toBe("2314 قطعة");
  });

  it("never prints a negative or fractional count", () => {
    expect(countedNoun(-3, PIECE_FORMS)).toBe("3 قطع");
    expect(countedNoun(2.7, PIECE_FORMS)).toBe("قطعتان");
  });
});
