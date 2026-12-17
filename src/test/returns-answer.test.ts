import { describe, expect, it } from "vitest";
import { isReturnsQuestion, returnsAnswer } from "@/lib/returns-answer";
import { RETURN_RIGHTS, RETURNS_LAW_LINE } from "@/lib/returns-policy";

describe("isReturnsQuestion", () => {
  it("recognises the ways a customer asks about returning something", () => {
    for (const q of ["عندكم استرجاع؟", "ينفع أستبدل الجراب؟", "عايز أرجع المنتج", "الاسترداد بياخد قد إيه"]) {
      expect(isReturnsQuestion(q)).toBe(true);
    }
  });

  it("leaves other questions alone", () => {
    for (const q of ["عايز باور بانك", "الشحن بيوصل امتى؟", "عندكم جرابات لآيفون؟"]) {
      expect(isReturnsQuestion(q)).toBe(false);
    }
  });
});

describe("returnsAnswer", () => {
  it("quotes the published returns wording word for word", () => {
    const answer = returnsAnswer();
    expect(answer).toContain(RETURNS_LAW_LINE);
    for (const right of RETURN_RIGHTS) {
      expect(answer).toContain(right.title);
      expect(answer).toContain(right.body);
    }
  });

  it("tells the customer how to start", () => {
    expect(returnsAnswer()).toContain("واتساب");
  });

  it("names the two windows separately, never as one number", () => {
    const answer = returnsAnswer();
    expect(answer).toContain("1) 14 يوم من غير سبب (حق التغيير):");
    expect(answer).toContain("2) عيب أو منتج غير مطابق: 30 يوم (حق العيب أو عدم المطابقة):");
    expect(answer).not.toMatch(/30 يوم من غير سبب/);
    expect(answer.indexOf("14 يوم من غير سبب")).toBeLessThan(answer.indexOf("30 يوم"));
  });
});
