/**
 * One place that turns whatever a customer typed into a WhatsApp number.
 *
 * Egypt's country code is 20, and a local mobile is 01X XXXXXXXX, so the
 * international form is 20 + the number without its leading zero:
 * 01001266115 -> 201001266115. Everything else that looks like a phone number
 * (a plus, 00, spaces, dashes, brackets) is normalised the same way, and
 * anything that is not a real Egyptian mobile comes back as null so no link is
 * built from it.
 */
export function toEgyptWhatsAppNumber(value: string | null | undefined): string | null {
  const raw = (value ?? "").trim();
  if (!raw) return null;

  let digits = raw.replace(/[^\d]/g, "");
  if (!digits) return null;

  // 0020... is the international prefix written the long way.
  if (digits.startsWith("00")) digits = digits.slice(2);

  // Already international.
  if (digits.startsWith("20")) {
    return /^20(10|11|12|15)\d{8}$/.test(digits) ? digits : null;
  }

  // Local form with the trunk zero.
  if (digits.startsWith("0")) {
    const national = digits.slice(1);
    return /^(10|11|12|15)\d{8}$/.test(national) ? `20${national}` : null;
  }

  // National form typed without the zero.
  return /^(10|11|12|15)\d{8}$/.test(digits) ? `20${digits}` : null;
}

/** A wa.me link for a customer's number, or null when the number is unusable. */
export function customerWhatsAppLink(
  phone: string | null | undefined,
  text?: string,
): string | null {
  const number = toEgyptWhatsAppNumber(phone);
  if (!number) return null;
  const base = `https://wa.me/${number}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}
