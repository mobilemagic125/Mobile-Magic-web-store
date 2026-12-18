/**
 * Telling him an order arrived, while he is looking at the desk.
 *
 * The email alert already goes out on every order, but an email is not where he
 * works: he packs from the desk on his phone. So the desk itself says it, out
 * loud if he wants it to, and keeps a count until he looks at الطلبات.
 */
import { formatPrice } from "@/lib/catalog";

export interface NewOrderAlert {
  reference: string;
  customerName: string;
  governorate: string | null;
  total: number;
  createdAt: string;
}

/** «طلب جديد MM-481322 — 870 ج.م · الجيزة» */
export function newOrderMessage(order: NewOrderAlert): string {
  const where = (order.governorate ?? "").trim();
  return `طلب جديد ${order.reference} — ${formatPrice(order.total)}${where ? ` · ${where}` : ""}`;
}

/**
 * A two-note chime. Browsers only allow sound after the page has been touched
 * once, so this stays silent until then and never throws.
 */
export function playNewOrderChime(now: number = Date.now()): void {
  try {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const context = new Ctor();
    const gain = context.createGain();
    gain.gain.value = 0.08;
    gain.connect(context.destination);

    [880, 1174.7].forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      const start = context.currentTime + index * 0.16;
      oscillator.connect(gain);
      oscillator.start(start);
      oscillator.stop(start + 0.14);
    });

    window.setTimeout(() => void context.close().catch(() => undefined), 900);
  } catch {
    // A silent alert is better than a broken desk.
  }
  void now;
}

const SOUND_KEY = "mobile-magic:new-order-sound";

export function soundEnabled(): boolean {
  try {
    return window.localStorage.getItem(SOUND_KEY) !== "off";
  } catch {
    return true;
  }
}

export function setSoundEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(SOUND_KEY, enabled ? "on" : "off");
  } catch {
    // Private mode: the choice just does not survive the visit.
  }
}
