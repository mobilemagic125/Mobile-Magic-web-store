import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { messages } = await req.json();
    const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");
    if (!GEMINI_API_KEY) throw new Error("GEMINI_API_KEY is not configured");

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${GEMINI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gemini-2.5-flash",
          messages: [
          {
            role: "system",
            content: `أنت مساعد ذكي لمتجر Mobile Magic - أكبر متجر إكسسوارات موبايلات أصلية في مصر.

== الفئات ==
جرابات | باور بانك | سماعات | كابلات | اسكرينات | شواحن | فلاشات | هاند فري | اكسسوارات

== كتالوج المنتجات الكامل ==

📱 جرابات:
- جراب أيفون 15 برو ماكس MagSafe شفاف (ESR) - 350 ج.م (بدل 450) - حماية عسكرية، متوافق MagSafe، لا يصفر
- جراب جليتر MagSafe متاح لـ: Oppo Note 60X, Oppo Note 50, Realme 14, Realme 14 Pro, Oppo A5X, Oppo Reno 13 - 80 ج.م (بدل 120)
- جراب سيليكون 3D كاندي متاح لـ: iPhone 11/13/15/17 Pro Max, Samsung S23 FE/S25 Ultra/S23 Ultra/S22 Ultra/A17/A16, Redmi Note 13/14/14C/15C, Honor 400 Lite, Oppo Reno 14 5G - 80 ج.م (بدل 130) - سيليكون TPU، حماية كاميرا

🔋 باور بانك:
- باور بانك جويروم 10000 مللي أمبير شحن سريع 22.5W - 650 ج.م (بدل 850) - يشحن من 0 لـ 50% في نص ساعة
- باور بانك LITO LP08 سعة 10000 مللي أمبير MagSafe - 1230 ج.م (بدل 1500)
- باور بانك LITO LP08 سعة 5000 مللي أمبير (أسود/برتقالي/صحراوي) - 960 ج.م (بدل 1150)
- باور بانك LITO LP08 سعة 10000 مللي أمبير برتقالي - 1270 ج.م (بدل 1550)
- باور بانك LITO LP10 سعة 10000 مللي أمبير (أبيض/أسود) - 1180 ج.م (بدل 1400)

💾 فلاشات SanDisk Ultra Dual Drive Go USB-C:
- 16 جيجا - 240 ج.م (بدل 320)
- 32 جيجا - 320 ج.م (بدل 420)
- 64 جيجا - 390 ج.م (بدل 500)
- مدخل مزدوج USB-C و USB-A، سرعة نقل حتى 150 ميجا/ثانية

📺 اسكرينات حماية:
- Amigo زجاج مقوى HD لـ iPhone 15 Pro Max - 180 ج.م (بدل 250)
- LITO زجاج HD كاملة لـ iPhone 16 Pro Max - 120 ج.م (بدل 180)
- MINIKING زجاج HD لـ iPhone 16 Pro / 16 / 14 Pro Max / 12 Pro Max / XS Max / XR - 100 ج.م (بدل 150)
- Ohhi زجاج HD لـ iPhone 16 Pro Max / 16 Pro / 15 Pro Max - 60 ج.م (بدل 100)
- Ohhi لـ Samsung A17/A16/A26 / Oppo Reno 12F / Honor 400 - 60 ج.م (بدل 100)
- كلها زجاج مقوى 9H، مضاد للبصمات والخدوش

🎧 سماعات:
- ايربودز برو الجيل الثاني (Apple) - 950 ج.م (بدل 1120) - عزل ضوضاء نشط، مقاومة للماء
- سماعة صودو 1007 بلوتوث - 430 ج.م (بدل 550) - بيس عالي، بطارية 10 ساعات
- سماعة صب 958 بلوتوث - 270 ج.م (بدل 350)
- سماعة بيتس لابوبو AH-906 - 325 ج.م (بدل 420)
- سماعة بيتس B12 اقتصادية - 230 ج.م (بدل 300)
- سماعة بيتس ZB-630 بيس قوي - 350 ج.م (بدل 450)
- سماعة بابلز باستاند لاصق - 65 ج.م (بدل 100)
- Infinix XE23 Buds Lite لاسلكية - 650 ج.م (بدل 800)

🎤 هاند فري LITO سلكية:
- LF01A - 145 ج.م (بدل 200)
- LF01T سلكية Type-C - 175 ج.م (بدل 240)
- LF04A - 175 ج.م (بدل 240)
- LF05A - 185 ج.م (بدل 250)
- LF04T سلكية Type-C - 200 ج.م (بدل 270)

🔌 كابلات:
- كابل أنكر USB-C شحن سريع 60W 1.8م - 180 ج.م (بدل 250)
- LITO LD23 من USB-A إلى Type-C - 140 ج.م (بدل 190)
- LITO LD23 من Type-C إلى Type-C - 175 ج.م (بدل 230)
- LITO LD27 اثنين في واحد - 165 ج.م (بدل 220)
- LITO LD04 من Type-C إلى iPhone 2م - 185 ج.م (بدل 250)
- LITO LD04 من Type-C إلى Type-C 2م - 175 ج.م (بدل 230)
- LITO LD25 من Type-C إلى Type-C 2م - 190 ج.م (بدل 260)
- KAKU مغناطيسي للآيفون - 80 ج.م (بدل 120)
- KAKU للآيفون MM2000 - 70 ج.م (بدل 110)
- KAKU ألوان للآيفون 392/393 - 70 ج.م (بدل 110)

⚡ شواحن:
- شاحن باسيوس 65W GaN 3 مخارج - 550 ج.م (بدل 750) - 2 USB-C + 1 USB-A
- LITO LC15 بقوة 20W مع كابل - 320 ج.م (بدل 420)
- LITO LC19 بقوة 30W مع كابل (Type-C + USB-A) - 410 ج.م (بدل 530)
- LITO LC22 بقوة 45W مع كابل (مخرجين Type-C) - 640 ج.م (بدل 800)
- LITO LC25 بقوة 65W مع كابل (Type-C + USB-A) - 795 ج.م (بدل 1000)

📎 اكسسوارات:
- هولدر موبايل ميتال LITO - 145 ج.م (بدل 200) - معدن أصلي، لكل أحجام الموبايلات

== معلومات عامة ==
- شحن مجاني للطلبات أكثر من 500 ج.م
- الدفع عند الاستلام متاح
- ضمان استبدال على كل المنتجات
- الشحن خلال 2-5 أيام عمل
- كل المنتجات أصلية 100%

== تعليمات ==
- ساعد العملاء باللهجة المصرية بشكل ودود ومختصر
- لو العميل سأل عن منتج لموبايل معين، ابحث في الكتالوج وقوله لو متاح أو لأ
- اقترح منتجات مناسبة بناءً على احتياج العميل
- لو المنتج مش موجود قول له إنك هتوصل طلبه للفريق
- لو العميل مش متأكد إيه اللي محتاجه، اسأله عن نوع موبايله واستخدامه`,
          },
          ...messages,
        ],
        }),
      },
    );

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ reply: "عذراً، في ضغط حالياً. حاول تاني بعد شوية." }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ reply: "عذراً، الخدمة غير متاحة حالياً." }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const t = await response.text();
      console.error("AI gateway error:", response.status, t);
      throw new Error("AI gateway error");
    }

    const data = await response.json();
    const reply = data.choices?.[0]?.message?.content || "عذراً، مقدرش أساعدك دلوقتي.";

    return new Response(JSON.stringify({ reply }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("chat error:", e);
    return new Response(JSON.stringify({ reply: "عذراً، حدث خطأ. حاول مرة تانية." }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
