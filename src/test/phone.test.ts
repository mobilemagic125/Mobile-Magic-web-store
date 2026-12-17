import { describe, expect, it } from "vitest";
import { customerWhatsAppLink, toEgyptWhatsAppNumber } from "@/lib/phone";

/**
 * The alert that reaches the shop owner must never carry a link that opens a
 * chat with nobody. Every shape a customer can type has to normalise to the
 * same international number, and anything unusable has to produce no link at
 * all rather than a broken one.
 */
describe("toEgyptWhatsAppNumber", () => {
  const sameNumber = [
    "01001266115",
    "0100 126 6115",
    "0100-126-6115",
    "+201001266115",
    "+20 100 126 6115",
    "00201001266115",
    "201001266115",
    "1001266115",
    " 01001266115 ",
    "(0100) 1266115",
  ];

  for (const input of sameNumber) {
    it(`reads ${JSON.stringify(input)} as 201001266115`, () => {
      expect(toEgyptWhatsAppNumber(input)).toBe("201001266115");
    });
  }

  it("accepts every live Egyptian mobile prefix", () => {
    expect(toEgyptWhatsAppNumber("01100126611")).toBe("201100126611");
    expect(toEgyptWhatsAppNumber("01200126611")).toBe("201200126611");
    expect(toEgyptWhatsAppNumber("01500126611")).toBe("201500126611");
  });

  const unusable = [
    "",
    "   ",
    "abc",
    "0100 126 611",
    "010012661155",
    "05001266115",
    "02001266115",
    "+44 7700 900123",
    "+20100126611",
    "0000",
  ];

  for (const input of unusable) {
    it(`refuses ${JSON.stringify(input)}`, () => {
      expect(toEgyptWhatsAppNumber(input)).toBeNull();
    });
  }
});

describe("customerWhatsAppLink", () => {
  it("builds the international link the store already uses", () => {
    expect(customerWhatsAppLink("01001266115")).toBe("https://wa.me/201001266115");
  });

  it("keeps the prefilled message encoded", () => {
    const link = customerWhatsAppLink("0100 126 6115", "بخصوص طلبك");
    expect(link).toBe(
      `https://wa.me/201001266115?text=${encodeURIComponent("بخصوص طلبك")}`,
    );
  });

  it("returns nothing at all for a number it cannot use", () => {
    expect(customerWhatsAppLink("")).toBeNull();
    expect(customerWhatsAppLink(null)).toBeNull();
    expect(customerWhatsAppLink("05001266115")).toBeNull();
    expect(customerWhatsAppLink("not a phone")).toBeNull();
  });
});
