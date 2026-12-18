import { describe, it, expect, afterEach } from "vitest";
import {
  newOrderMessage,
  playNewOrderChime,
  setSoundEnabled,
  soundEnabled,
} from "@/lib/order-alerts";

describe("the new-order alert", () => {
  afterEach(() => {
    window.localStorage.clear();
  });

  it("says the order number, the money and where it is going", () => {
    expect(
      newOrderMessage({
        reference: "MM-481322",
        customerName: "محمود",
        governorate: "الجيزة",
        total: 870,
        createdAt: "2026-12-19T00:01:00+02:00",
      }),
    ).toBe("طلب جديد MM-481322 — 870 ج.م · الجيزة");
  });

  it("leaves out a governorate it does not have", () => {
    const message = newOrderMessage({
      reference: "MM-1",
      customerName: "سارة",
      governorate: "  ",
      total: 200,
      createdAt: "",
    });
    expect(message).toBe("طلب جديد MM-1 — 200 ج.م");
  });

  it("remembers whether he wants the sound on", () => {
    expect(soundEnabled()).toBe(true);
    setSoundEnabled(false);
    expect(soundEnabled()).toBe(false);
    setSoundEnabled(true);
    expect(soundEnabled()).toBe(true);
  });

  it("never throws when the browser gives it no audio", () => {
    expect(() => playNewOrderChime()).not.toThrow();
  });
});
