import glitterCaseImg from "@/assets/products/glitter-case.png";
import candyCaseImg from "@/assets/products/candy-case.png";
import powerbankImg from "@/assets/products/powerbank-lito.png";
import sandiskFlashImg from "@/assets/products/sandisk-flash.png";
import screenProtectorImg from "@/assets/products/screen-protector.png";
import headphonesImg from "@/assets/products/headphones.png";
import handsfreeImg from "@/assets/products/handsfree.png";
import cableImg from "@/assets/products/cable.png";
import chargerImg from "@/assets/products/charger.png";
import phoneHolderImg from "@/assets/products/phone-holder.png";
import earbudsImg from "@/assets/products/earbuds.png";
import clearCaseImg from "@/assets/products/clear-case.png";

export interface Product {
  id: string;
  name: string;
  brand: string;
  category: string;
  price: number;
  originalPrice: number;
  discount: number;
  rating: number;
  reviewCount: number;
  image: string;
  images?: string[];
  description: string;
  features: string[];
  stock: number;
  sold: number;
}

export interface Category {
  id: string;
  name: string;
  image: string;
  tagline: string;
}

/** Deterministic rating within existing product range so values stay consistent across reloads */
const deterministicRating = (id: string, min: number, span: number): number => {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) % 1000;
  }
  const value = min + (hash / 1000) * span;
  return Math.round(value * 10) / 10;
};

export const categories: Category[] = [
  { id: "cases", name: "جرابات", image: glitterCaseImg, tagline: "حماية وأناقة لكل الموبايلات" },
  { id: "powerbanks", name: "باور بانك", image: powerbankImg, tagline: "طاقة وشحن سريع طوال اليوم" },
  { id: "earbuds", name: "سماعات", image: headphonesImg, tagline: "صوت نقي وعزل ضوضاء" },
  { id: "cables", name: "كابلات", image: cableImg, tagline: "شحن سريع ونقل بيانات آمن" },
  { id: "screens", name: "اسكرينات", image: screenProtectorImg, tagline: "زجاج مقوى 9H ضد الخدوش" },
  { id: "chargers", name: "شواحن", image: chargerImg, tagline: "شحن فائق GaN و PD" },
  { id: "flashdrives", name: "فلاشات", image: sandiskFlashImg, tagline: "تخزين ونقل سريع USB-C" },
  { id: "handsfree", name: "هاند فري", image: handsfreeImg, tagline: "سماعات سلكية واضحة للمكالمات" },
  { id: "accessories", name: "اكسسوارات", image: phoneHolderImg, tagline: "حوامل وإكسسوارات عملية" },
];

export const products: Product[] = [
  // ============ EXISTING PRODUCTS ============
  {
    id: "joyroom-pb-10000",
    name: "باور بانك جويروم الأصلي 10000 مللي أمبير - شحن سريع 22.5W",
    brand: "Joyroom",
    category: "powerbanks",
    price: 650,
    originalPrice: 850,
    discount: 23,
    rating: 4.5,
    reviewCount: 45,
    image: powerbankImg,
    images: [powerbankImg],
    description: "موبايلك بيفصل شحن في نص اليوم؟ مع باور بانك جويروم هتقدر تشحن موبايلك من 0 لـ 50% في نص ساعة بس! خفيف، شيك، وبيجي بضمان حقيقي عشان تشتري وأنت مطمن.",
    features: [
      "يدعم الشحن السريع PD و QC بقوة 22.5W.",
      "يشحن موبايلك مرتين ونصف (حسب سعة البطارية).",
      "حجم مدمج وتقدر تحطه في جيبك بسهولة.",
    ],
    stock: 3,
    sold: 150,
  },
  {
    id: "airpods-pro-2",
    name: "سماعة ايربودز برو الجيل الثاني - توافق تام وعزل ضوضاء",
    brand: "Apple",
    category: "earbuds",
    price: 950,
    originalPrice: 1120,
    discount: 15,
    rating: 5,
    reviewCount: 120,
    image: earbudsImg,
    description: "سماعة ايربودز برو بتقنية عزل الضوضاء النشط. صوت نقي وبطارية تدوم طول اليوم.",
    features: [
      "عزل ضوضاء نشط متطور.",
      "بطارية تدوم حتى 6 ساعات.",
      "مقاومة للعرق والماء.",
    ],
    stock: 8,
    sold: 230,
  },
  {
    id: "anker-cable-usbc",
    name: "كابل أنكر USB-C شحن سريع 60W - 1.8 متر",
    brand: "Anker",
    category: "cables",
    price: 180,
    originalPrice: 250,
    discount: 28,
    rating: 4.8,
    reviewCount: 89,
    image: cableImg,
    description: "كابل أنكر الأصلي بجودة عالية ومتانة فائقة. يدعم الشحن السريع حتى 60 واط.",
    features: [
      "طول 1.8 متر مناسب للاستخدام اليومي.",
      "يدعم شحن سريع PD حتى 60W.",
      "غلاف نايلون مقاوم للتشابك.",
    ],
    stock: 25,
    sold: 340,
  },
  {
    id: "iphone15-case-magsafe",
    name: "جراب أيفون 15 برو ماكس MagSafe - شفاف مقاوم للصدمات",
    brand: "ESR",
    category: "cases",
    price: 350,
    originalPrice: 450,
    discount: 22,
    rating: 4.7,
    reviewCount: 67,
    image: clearCaseImg,
    description: "جراب شفاف يحمي موبايلك من الصدمات مع دعم كامل لـ MagSafe.",
    features: [
      "حماية عسكرية من السقوط حتى 3 أمتار.",
      "متوافق مع شواحن MagSafe.",
      "شفاف لا يصفر مع الوقت.",
    ],
    stock: 15,
    sold: 180,
  },
  {
    id: "screen-protector-samsung",
    name: "اسكرينة حماية سامسونج S24 الترا - زجاج مقوى 9H",
    brand: "Spigen",
    category: "screens",
    price: 200,
    originalPrice: 280,
    discount: 29,
    rating: 4.6,
    reviewCount: 55,
    image: screenProtectorImg,
    description: "حماية كاملة لشاشة موبايلك بزجاج مقوى بصلابة 9H.",
    features: [
      "صلابة 9H ضد الخدوش.",
      "تغطية كاملة للشاشة.",
      "مضاد للبصمات والزيوت.",
    ],
    stock: 30,
    sold: 200,
  },
  {
    id: "baseus-charger-65w",
    name: "شاحن باسيوس 65W GaN - 3 مخارج شحن سريع",
    brand: "Baseus",
    category: "chargers",
    price: 550,
    originalPrice: 750,
    discount: 27,
    rating: 4.9,
    reviewCount: 38,
    image: chargerImg,
    description: "شاحن بتقنية GaN المتطورة. صغير الحجم لكن بقوة 65 واط يشحن اللابتوب والموبايل.",
    features: [
      "تقنية GaN لحجم أصغر وكفاءة أعلى.",
      "3 مخارج: 2 USB-C + 1 USB-A.",
      "حماية ذكية من الحرارة الزائدة.",
    ],
    stock: 12,
    sold: 95,
  },

  // ============ GLITTER MAGSAFE CASES ============
  ...[
    { id: "glitter-case-oppo-note60x", name: "جراب جليتر أنيق مع MagSafe لـ Oppo Note 60X", reviewCount: 18, sold: 45 },
    { id: "glitter-case-oppo-note50", name: "جراب جليتر أنيق مع MagSafe لـ Oppo Note 50", reviewCount: 15, sold: 38 },
    { id: "glitter-case-realme-14", name: "جراب جليتر أنيق مع MagSafe لـ Realme 14", reviewCount: 12, sold: 30 },
    { id: "glitter-case-realme-14pro", name: "جراب جليتر أنيق مع MagSafe لـ Realme 14 Pro", reviewCount: 10, sold: 25 },
    { id: "glitter-case-oppo-a5x", name: "جراب جليتر أنيق مع MagSafe لـ Oppo A5X", reviewCount: 14, sold: 35 },
    { id: "glitter-case-oppo-reno13", name: "جراب جليتر أنيق مع MagSafe لـ Oppo Reno 13", reviewCount: 16, sold: 40 },
  ].map((item) => ({
    ...item,
    brand: "Fashion",
    category: "cases",
    price: 80,
    originalPrice: 120,
    discount: 33,
    rating: deterministicRating(item.id, 4.3, 0.3),
    image: glitterCaseImg,
    description: "جراب أنيق بتصميم جليتر لامع يدي موبايلك لوك شيك ومميز. متوافق مع MagSafe وبيوفر حماية ممتازة من الصدمات والخدوش.",
    features: [
      "تصميم جليتر لامع وأنيق.",
      "متوافق مع شواحن MagSafe.",
      "حماية كاملة للكاميرا والشاشة.",
    ],
    stock: 20,
  })),

  // ============ 3D CANDY CASES ============
  ...[
    { id: "candy-case-iphone-11", name: "جراب سيليكون 3D كاندي لـ iPhone 11 - حماية كاميرا", reviewCount: 22, sold: 60 },
    { id: "candy-case-iphone-15", name: "جراب سيليكون 3D كاندي لـ iPhone 15 - حماية كاميرا", reviewCount: 28, sold: 55 },
    { id: "candy-case-iphone-13pm", name: "جراب سيليكون 3D كاندي لـ iPhone 13 Pro Max - حماية كاميرا", reviewCount: 20, sold: 42 },
    { id: "candy-case-iphone-17pm", name: "جراب سيليكون 3D كاندي لـ iPhone 17 Pro Max - حماية كاميرا", reviewCount: 10, sold: 15 },
    { id: "candy-case-iphone-13", name: "جراب سيليكون 3D كاندي لـ iPhone 13 - حماية كاميرا", reviewCount: 18, sold: 38 },
    { id: "candy-case-samsung-s23fe", name: "جراب سيليكون 3D كاندي لـ Samsung S23 FE - حماية كاميرا", reviewCount: 14, sold: 30 },
    { id: "candy-case-samsung-s25u", name: "جراب سيليكون 3D كاندي لـ Samsung S25 Ultra - حماية كاميرا", reviewCount: 12, sold: 20 },
    { id: "candy-case-samsung-s23u", name: "جراب سيليكون 3D كاندي لـ Samsung S23 Ultra - حماية كاميرا", reviewCount: 16, sold: 35 },
    { id: "candy-case-samsung-a17", name: "جراب سيليكون 3D كاندي لـ Samsung A17 - حماية كاميرا", reviewCount: 10, sold: 22 },
    { id: "candy-case-samsung-s22u", name: "جراب سيليكون 3D كاندي لـ Samsung S22 Ultra - حماية كاميرا", reviewCount: 14, sold: 28 },
    { id: "candy-case-samsung-a16", name: "جراب سيليكون 3D كاندي لـ Samsung A16 - حماية كاميرا", reviewCount: 11, sold: 18 },
    { id: "candy-case-redmi-note13", name: "جراب سيليكون 3D كاندي لـ Redmi Note 13 4G - حماية كاميرا", reviewCount: 13, sold: 25 },
    { id: "candy-case-honor-400lite", name: "جراب سيليكون 3D كاندي لـ Honor 400 Lite - حماية كاميرا", reviewCount: 8, sold: 15 },
    { id: "candy-case-oppo-reno14", name: "جراب سيليكون 3D كاندي لـ Oppo Reno 14 5G - حماية كاميرا", reviewCount: 9, sold: 12 },
    { id: "candy-case-redmi-14c", name: "جراب سيليكون 3D كاندي لـ Redmi 14C 4G - حماية كاميرا", reviewCount: 11, sold: 20 },
    { id: "candy-case-redmi-15c", name: "جراب سيليكون 3D كاندي لـ Redmi 15C - حماية كاميرا", reviewCount: 7, sold: 10 },
    { id: "candy-case-redmi-note14", name: "جراب سيليكون 3D كاندي لـ Redmi Note 14 4G - حماية كاميرا", reviewCount: 9, sold: 14 },
  ].map((item) => ({
    ...item,
    brand: "3D Candy",
    category: "cases",
    price: 80,
    originalPrice: 130,
    discount: 38,
    rating: deterministicRating(item.id, 4.3, 0.5),
    image: candyCaseImg,
    description: "جراب سيليكون ناعم بأشكال كاندي ثلاثية الأبعاد مع حماية كاملة للكاميرا. تصميم مرح وألوان جذابة تخلي موبايلك مميز.",
    features: [
      "سيليكون TPU مرن ومقاوم للصدمات.",
      "أشكال كاندي 3D بارزة وجذابة.",
      "حماية مرتفعة للكاميرا.",
    ],
    stock: 20,
  })),

  // ============ POWER BANKS ============
  {
    id: "lito-lp08-10000",
    name: "باور بانك LITO LP08 بسعة 10000 مللي أمبير مع MagSafe",
    brand: "LITO",
    category: "powerbanks",
    price: 1230,
    originalPrice: 1500,
    discount: 18,
    rating: 4.8,
    reviewCount: 32,
    image: powerbankImg,
    description: "باور بانك LITO LP08 بسعة 10000 مللي أمبير مع دعم MagSafe للشحن اللاسلكي. تصميم أنيق وشحن سريع يخليك متطمن طول اليوم.",
    features: [
      "سعة 10000 مللي أمبير تشحن موبايلك أكتر من مرة.",
      "دعم MagSafe للشحن اللاسلكي المغناطيسي.",
      "تصميم مدمج وخفيف الوزن.",
    ],
    stock: 10,
    sold: 85,
  },
  ...[
    { id: "lito-lp08-5000-black", name: "باور بانك LITO LP08 سعة 5000 مللي أمبير - أسود", price: 960, originalPrice: 1150, reviewCount: 20, sold: 60 },
    { id: "lito-lp08-5000-orange", name: "باور بانك LITO LP08 سعة 5000 مللي أمبير - برتقالي", price: 960, originalPrice: 1150, reviewCount: 18, sold: 45 },
    { id: "lito-lp08-5000-desert", name: "باور بانك LITO LP08 سعة 5000 مللي أمبير - صحراوي", price: 960, originalPrice: 1150, reviewCount: 15, sold: 35 },
    { id: "lito-lp08-10000-orange", name: "باور بانك LITO LP08 سعة 10000 مللي أمبير - برتقالي", price: 1270, originalPrice: 1550, reviewCount: 22, sold: 55 },
    { id: "lito-lp10-10000-white", name: "باور بانك LITO LP10 سعة 10000 مللي أمبير - أبيض", price: 1180, originalPrice: 1400, reviewCount: 25, sold: 70 },
    { id: "lito-lp10-10000-black", name: "باور بانك LITO LP10 سعة 10000 مللي أمبير - أسود", price: 1180, originalPrice: 1400, reviewCount: 28, sold: 75 },
  ].map((item) => ({
    ...item,
    brand: "LITO",
    category: "powerbanks",
    discount: Math.round((1 - item.price / item.originalPrice) * 100),
    rating: deterministicRating(item.id, 4.6, 0.2),
    image: powerbankImg,
    description: `باور بانك LITO بسعة عالية وتصميم أنيق. شحن سريع وآمن يخليك متطمن طول اليوم.`,
    features: [
      "شحن سريع وآمن.",
      "تصميم مدمج وخفيف الوزن.",
      "حماية ذكية من الشحن الزائد.",
    ],
    stock: 10,
  })),

  // ============ FLASH DRIVES ============
  ...[
    { id: "sandisk-16gb", name: "فلاشة SanDisk Ultra Dual Drive Go USB-C بسعة 16 جيجا", price: 240, originalPrice: 320, reviewCount: 35, sold: 90, cap: "16 جيجابايت" },
    { id: "sandisk-32gb", name: "فلاشة SanDisk Ultra Dual Drive Go USB-C بسعة 32 جيجا", price: 320, originalPrice: 420, reviewCount: 42, sold: 110, cap: "32 جيجابايت" },
    { id: "sandisk-64gb", name: "فلاشة SanDisk Ultra Dual Drive Go USB-C بسعة 64 جيجا", price: 390, originalPrice: 500, reviewCount: 50, sold: 130, cap: "64 جيجابايت" },
  ].map((item) => ({
    id: item.id,
    name: item.name,
    brand: "SanDisk",
    category: "flashdrives",
    price: item.price,
    originalPrice: item.originalPrice,
    discount: Math.round((1 - item.price / item.originalPrice) * 100),
    rating: deterministicRating(item.id, 4.7, 0.2),
    reviewCount: item.reviewCount,
    image: sandiskFlashImg,
    description: `فلاشة SanDisk بمدخل USB-C و USB-A في نفس الوقت. تنقل ملفاتك بين الموبايل واللابتوب بسهولة وسرعة. سعة ${item.cap}.`,
    features: [
      "مدخل مزدوج USB-C و USB-A.",
      `سعة ${item.cap}.`,
      "سرعة نقل عالية حتى 150 ميجا/ثانية.",
    ],
    stock: 18,
    sold: item.sold,
  })),

  // ============ SCREEN PROTECTORS ============
  ...[
    { id: "amigo-screen-ip15pm", name: "اسكرينة Amigo زجاج مقوى HD لـ iPhone 15 Pro Max", brand: "Amigo", price: 180, originalPrice: 250, reviewCount: 30, sold: 80 },
    { id: "lito-screen-ip16pm", name: "اسكرينة LITO زجاج HD كاملة لـ iPhone 16 Pro Max", brand: "LITO", price: 120, originalPrice: 180, reviewCount: 22, sold: 65 },
    { id: "miniking-screen-ip16pro", name: "اسكرينة MINIKING زجاج HD لـ iPhone 16 Pro", brand: "MINIKING", price: 100, originalPrice: 150, reviewCount: 18, sold: 50 },
    { id: "miniking-screen-ip16", name: "اسكرينة MINIKING زجاج HD لـ iPhone 16", brand: "MINIKING", price: 100, originalPrice: 150, reviewCount: 15, sold: 45 },
    { id: "miniking-screen-ip14pm", name: "اسكرينة MINIKING زجاج HD لـ iPhone 14 Pro Max", brand: "MINIKING", price: 100, originalPrice: 150, reviewCount: 20, sold: 55 },
    { id: "miniking-screen-ip12pm", name: "اسكرينة MINIKING زجاج HD لـ iPhone 12 Pro Max", brand: "MINIKING", price: 100, originalPrice: 150, reviewCount: 18, sold: 40 },
    { id: "miniking-screen-ipxmax", name: "اسكرينة MINIKING زجاج HD لـ iPhone XS Max / 11 Pro Max", brand: "MINIKING", price: 100, originalPrice: 150, reviewCount: 22, sold: 35 },
    { id: "miniking-screen-ipxr", name: "اسكرينة MINIKING زجاج HD لـ iPhone XR / 11", brand: "MINIKING", price: 100, originalPrice: 150, reviewCount: 20, sold: 30 },
    { id: "ohhi-screen-ip16pm", name: "اسكرينة Ohhi زجاج HD لـ iPhone 16 Pro Max", brand: "Ohhi", price: 60, originalPrice: 100, reviewCount: 12, sold: 25 },
    { id: "ohhi-screen-ip16pro", name: "اسكرينة Ohhi زجاج HD لـ iPhone 16 Pro", brand: "Ohhi", price: 60, originalPrice: 100, reviewCount: 10, sold: 20 },
    { id: "ohhi-screen-ip15pm", name: "اسكرينة Ohhi زجاج HD لـ iPhone 15 Pro Max", brand: "Ohhi", price: 60, originalPrice: 100, reviewCount: 14, sold: 22 },
    { id: "ohhi-screen-samsung-a17", name: "اسكرينة Ohhi لـ Samsung A17 / A16 / A26", brand: "Ohhi", price: 60, originalPrice: 100, reviewCount: 10, sold: 18 },
    { id: "ohhi-screen-oppo-reno12f", name: "اسكرينة Ohhi لـ Oppo Reno 12F", brand: "Ohhi", price: 60, originalPrice: 100, reviewCount: 8, sold: 15 },
    { id: "ohhi-screen-honor-400", name: "اسكرينة Ohhi لـ Honor 400", brand: "Ohhi", price: 60, originalPrice: 100, reviewCount: 7, sold: 12 },
  ].map((item) => ({
    ...item,
    category: "screens",
    discount: Math.round((1 - item.price / item.originalPrice) * 100),
    rating: deterministicRating(item.id, 4.1, 0.5),
    image: screenProtectorImg,
    description: `اسكرينة حماية ${item.brand} بزجاج مقوى عالي الجودة. حماية فائقة مع وضوح عالي.`,
    features: ["زجاج مقوى بصلابة 9H.", "وضوح HD عالي الشفافية.", "مضاد للبصمات والخدوش."],
    stock: 25,
  })),

  // ============ EARBUDS & HEADPHONES ============
  {
    id: "sodo-1007",
    name: "سماعة صودو 1007 بلوتوث - صوت قوي وبيس عالي",
    brand: "SODO",
    category: "earbuds",
    price: 430,
    originalPrice: 550,
    discount: 22,
    rating: 4.5,
    reviewCount: 35,
    image: headphonesImg,
    description: "سماعة صودو 1007 بلوتوث بتصميم أنيق وصوت قوي مع بيس عميق. مريحة في اللبس وبطارية طويلة.",
    features: [
      "بلوتوث 5.0 للاتصال السريع.",
      "بيس قوي وصوت نقي.",
      "بطارية تدوم حتى 10 ساعات.",
    ],
    stock: 15,
    sold: 95,
  },
  {
    id: "sub-958",
    name: "سماعة صب 958 بلوتوث - تصميم عصري",
    brand: "SUB",
    category: "earbuds",
    price: 270,
    originalPrice: 350,
    discount: 23,
    rating: 4.3,
    reviewCount: 22,
    image: headphonesImg,
    description: "سماعة صب 958 بتصميم عصري وصوت نقي. خفيفة ومريحة للاستخدام اليومي.",
    features: [
      "تصميم عصري وأنيق.",
      "صوت نقي وواضح.",
      "خفيفة الوزن ومريحة.",
    ],
    stock: 18,
    sold: 65,
  },
  ...[
    { id: "beats-labubu-906", name: "سماعة بيتس لابوبو AH-906 بلوتوث", price: 325, originalPrice: 420, reviewCount: 18, sold: 50 },
    { id: "beats-b12", name: "سماعة بيتس B12 بلوتوث - اقتصادية", price: 230, originalPrice: 300, reviewCount: 25, sold: 80 },
    { id: "beats-zb630", name: "سماعة بيتس ZB-630 بلوتوث - بيس قوي", price: 350, originalPrice: 450, reviewCount: 20, sold: 55 },
  ].map((item) => ({
    ...item,
    brand: "Beats",
    category: "earbuds",
    discount: Math.round((1 - item.price / item.originalPrice) * 100),
    rating: deterministicRating(item.id, 4.2, 0.4),
    image: headphonesImg,
    description: "سماعة بيتس بصوت ستيريو ممتاز وتصميم أنيق. مريحة في اللبس مع بطارية طويلة.",
    features: ["صوت ستيريو عالي الجودة.", "تصميم أنيق ومريح.", "بطارية طويلة العمر."],
    stock: 14,
  })),
  {
    id: "bubbles-stand",
    name: "سماعة بابلز باستاند لاصق",
    brand: "Bubbles",
    category: "earbuds",
    price: 65,
    originalPrice: 100,
    discount: 35,
    rating: 4.0,
    reviewCount: 30,
    image: handsfreeImg,
    description: "سماعة بابلز باستاند لاصق عملية وبسعر اقتصادي. مثالية للاستخدام اليومي.",
    features: [
      "استاند لاصق عملي.",
      "سعر اقتصادي جداً.",
      "خفيفة وسهلة الاستخدام.",
    ],
    stock: 40,
    sold: 120,
  },
  {
    id: "infinix-xe23-buds",
    name: "سماعة Infinix XE23 Buds Lite لاسلكية",
    brand: "Infinix",
    category: "earbuds",
    price: 650,
    originalPrice: 800,
    discount: 19,
    rating: 4.6,
    reviewCount: 15,
    image: earbudsImg,
    description: "سماعة Infinix XE23 Buds Lite لاسلكية بالكامل. صوت نقي وبطارية طويلة مع علبة شحن أنيقة.",
    features: [
      "لاسلكية بالكامل True Wireless.",
      "بطارية طويلة مع علبة شحن.",
      "صوت نقي وواضح.",
    ],
    stock: 10,
    sold: 40,
  },

  // ============ HANDSFREE ============
  ...[
    { id: "handsfree-lf01a", name: "سماعة هاند فري LITO LF01A سلكية", price: 145, originalPrice: 200, reviewCount: 20, sold: 60 },
    { id: "handsfree-lf01t", name: "سماعة هاند فري LITO LF01T سلكية Type-C", price: 175, originalPrice: 240, reviewCount: 18, sold: 50 },
    { id: "handsfree-lf04a", name: "سماعة هاند فري LITO LF04A سلكية", price: 175, originalPrice: 240, reviewCount: 15, sold: 45 },
    { id: "handsfree-lf05a", name: "سماعة هاند فري LITO LF05A سلكية", price: 185, originalPrice: 250, reviewCount: 12, sold: 35 },
    { id: "handsfree-lf04t", name: "سماعة هاند فري LITO LF04T سلكية Type-C", price: 200, originalPrice: 270, reviewCount: 14, sold: 40 },
  ].map((item) => ({
    ...item,
    brand: "LITO",
    category: "handsfree",
    discount: Math.round((1 - item.price / item.originalPrice) * 100),
    rating: deterministicRating(item.id, 4.3, 0.3),
    image: handsfreeImg,
    description: "سماعة هاند فري LITO سلكية بصوت نقي وواضح. مثالية للمكالمات والموسيقى.",
    features: ["صوت نقي وواضح.", "مايكروفون مدمج للمكالمات.", "كابل متين ومقاوم للتشابك."],
    stock: 20,
  })),

  // ============ CABLES ============
  ...[
    { id: "lito-ld23-ac", name: "كابل LITO LD23 من USB-A إلى Type-C", brand: "LITO", price: 140, originalPrice: 190, reviewCount: 25, sold: 75 },
    { id: "lito-ld23-cc", name: "كابل LITO LD23 من Type-C إلى Type-C", brand: "LITO", price: 175, originalPrice: 230, reviewCount: 20, sold: 60 },
    { id: "lito-ld27-2in1", name: "كابل LITO LD27 اثنين في واحد", brand: "LITO", price: 165, originalPrice: 220, reviewCount: 18, sold: 50 },
    { id: "lito-ld04-ciph-2m", name: "كابل LITO LD04 من Type-C إلى iPhone بطول 2 متر", brand: "LITO", price: 185, originalPrice: 250, reviewCount: 22, sold: 65 },
    { id: "lito-ld04-cc-2m", name: "كابل LITO LD04 من Type-C إلى Type-C بطول 2 متر", brand: "LITO", price: 175, originalPrice: 230, reviewCount: 19, sold: 55 },
    { id: "lito-ld25-cc-2m", name: "كابل LITO LD25 من Type-C إلى Type-C بطول 2 متر", brand: "LITO", price: 190, originalPrice: 260, reviewCount: 16, sold: 45 },
    { id: "kaku-magnetic-iphone", name: "كابل KAKU مغناطيسي للآيفون - 350KSC", brand: "KAKU", price: 80, originalPrice: 120, reviewCount: 28, sold: 85 },
    { id: "kaku-iphone-mm2000", name: "كابل KAKU للآيفون MM2000", brand: "KAKU", price: 70, originalPrice: 110, reviewCount: 30, sold: 100 },
    { id: "kaku-colors-iphone-392", name: "كابل KAKU ألوان للآيفون - 392KSC", brand: "KAKU", price: 70, originalPrice: 110, reviewCount: 22, sold: 70 },
    { id: "kaku-colors-iphone-393", name: "كابل KAKU ألوان للآيفون - 393KSC", brand: "KAKU", price: 70, originalPrice: 110, reviewCount: 20, sold: 65 },
  ].map((item) => ({
    ...item,
    category: "cables",
    discount: Math.round((1 - item.price / item.originalPrice) * 100),
    rating: deterministicRating(item.id, 4.2, 0.4),
    image: cableImg,
    description: `كابل ${item.brand} بجودة عالية. شحن سريع ونقل بيانات بأداء ممتاز.`,
    features: ["شحن سريع وآمن.", "كابل متين ومقاوم للثني.", "نقل بيانات عالي السرعة."],
    stock: 25,
  })),

  // ============ CHARGERS ============
  ...[
    { id: "lito-lc15-20w", name: "شاحن LITO LC15 بقوة 20W مع كابل Type-C", price: 320, originalPrice: 420, reviewCount: 25, sold: 70 },
    { id: "lito-lc19-30w", name: "شاحن LITO LC19 بقوة 30W مع كابل - Type-C + USB-A", price: 410, originalPrice: 530, reviewCount: 20, sold: 55 },
    { id: "lito-lc22-45w", name: "شاحن LITO LC22 بقوة 45W مع كابل - مخرجين Type-C", price: 640, originalPrice: 800, reviewCount: 15, sold: 40 },
    { id: "lito-lc25-65w", name: "شاحن LITO LC25 بقوة 65W مع كابل - Type-C + USB-A", price: 795, originalPrice: 1000, reviewCount: 18, sold: 35 },
  ].map((item) => ({
    ...item,
    brand: "LITO",
    category: "chargers",
    discount: Math.round((1 - item.price / item.originalPrice) * 100),
    rating: deterministicRating(item.id, 4.5, 0.3),
    image: chargerImg,
    description: `شاحن LITO بقوة عالية مع كابل مرفق. شحن سريع وآمن لموبايلك.`,
    features: ["شحن سريع PD.", "كابل Type-C مرفق.", "حماية ذكية من الحرارة الزائدة."],
    stock: 12,
  })),

  // ============ ACCESSORIES ============
  {
    id: "lito-phone-holder",
    name: "هولدر موبايل ميتال أوريجينال LITO",
    brand: "LITO",
    category: "accessories",
    price: 145,
    originalPrice: 200,
    discount: 28,
    rating: 4.4,
    reviewCount: 22,
    image: phoneHolderImg,
    description: "هولدر موبايل معدني أصلي من LITO. ثابت ومتين ومناسب لكل أنواع الموبايلات. مثالي للمكتب أو البيت.",
    features: [
      "معدن أصلي متين وثابت.",
      "متوافق مع كل أحجام الموبايلات.",
      "تصميم أنيق للمكتب.",
    ],
    stock: 20,
    sold: 55,
  },
];
