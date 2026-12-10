# Mobile Magic Store

متجر **Mobile Magic** الإلكتروني لإكسسوارات الهواتف الذكية الأصلية في مصر.

## التقنيات المستخدمة

- **React 18** + **TypeScript** + **Vite 5**
- **Tailwind CSS** + **Radix UI / shadcn-ui**
- **React Router 6** + **TanStack Query**
- **Supabase Edge Functions** (للمساعد الذكي)
- **Vitest** + **Testing Library** للاختبارات

## التشغيل محلياً

```bash
npm install
npm run dev
```

## الأوامر المتاحة

| الأمر | الوصف |
|---|---|
| `npm run dev` | تشغيل خادم التطوير المحلي |
| `npm run build` | بناء نسخة الإنتاج مع تقسيم الحزم |
| `npm run preview` | معاينة نسخة الإنتاج محلياً |
| `npm run test` | تشغيل اختبارات Vitest |
| `npm run lint` | فحص الكود باستخدام ESLint |
| `SITE_URL=https://yourdomain.com npm run sitemap` | توليد ملف `public/sitemap.xml` لنطاق موقعك |

## متغيرات البيئة (Environment Variables)

- `VITE_SUPABASE_URL` — رابط مشروع Supabase
- `VITE_SUPABASE_PUBLISHABLE_KEY` — المفتاح العام لمشروع Supabase
- `VITE_SITE_URL` — (اختياري) النطاق الرسمي للمتجر لاستخدامه في الروابط الأساسية `canonical` وبيانات `Schema.org`
- `GEMINI_API_KEY` — (في أسرار Supabase Edge Functions) لتشغيل المساعد الذكي عبر `supabase/functions/chat`
