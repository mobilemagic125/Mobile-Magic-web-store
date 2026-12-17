import { STORE_CONFIG } from "./catalog";
import { RETURN_RIGHTS, RETURNS_LAW_LINE } from "./returns-policy";

/**
 * Questions that are about returning or exchanging something. Kept narrow on
 * purpose: "ضمان" on its own is about the warranty card, not about returns.
 */
const RETURNS_PATTERN = /استرجاع|استبدال|استبدل|أستبدل|إرجاع|ارجاع|أرجّع|أرجع|ارجع المنتج|ترجيع|استرداد|فلوسي/;

export function isReturnsQuestion(text: string): boolean {
  return RETURNS_PATTERN.test(text);
}

/**
 * The chat answer to a returns question. Every sentence is the wording already
 * published on the returns page, so the two can never disagree.
 */
export function returnsAnswer(): string {
  const [noReason, defect] = RETURN_RIGHTS;
  return [
    "الاستبدال والاسترجاع في Mobile Magic. فيهم حقين مختلفين، وكل حق ليه مدة:",
    RETURNS_LAW_LINE,
    "",
    `1) ${noReason.title} (حق التغيير):`,
    noReason.body,
    "",
    `2) ${defect.title} (حق العيب أو عدم المطابقة):`,
    defect.body,
    "",
    `إزاي تبدأ: كلّمنا على واتساب ${STORE_CONFIG.whatsappDisplay} وقولنا رقم الطلب.`,
    "الحالات اللي القانون استثناها بتخص حق الـ14 يوم بس، وهي منشورة كاملة على صفحة «الاستبدال والاسترجاع».",
  ].join("\n");
}
