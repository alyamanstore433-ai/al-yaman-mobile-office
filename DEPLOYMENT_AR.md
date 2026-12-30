# دليل التشغيل والنشر — مكتب اليمان للموبايل (AL-YAMAN MOBILE OFFICE)

## 1. التشغيل المحلي الفوري (قاعدة بيانات SQLite حقيقية مدمجة)
يعمل الموقع مباشرة باستخدام قاعدة بيانات **SQLite** حقيقية تحتوي على جميع الجداول العشرة المطلوبة:
`users`, `customers`, `orders`, `order_files`, `services`, `prices`, `payments`, `order_status_history`, `offers`, `settings`.

```bash
cp .env.example .env.local
npm install
npm run dev
```

افتح الموقع على `http://localhost:3000`.
- **لوحة الإدارة**: `http://localhost:3000/admin`
- **بيانات الدخول الافتراضية** (غيّرها فوراً في `.env.local`):
  - البريد الإلكتروني: `admin@alyaman.iq`
  - كلمة المرور: `AlYaman@2026`

> مهم: تُحفظ ملفات الزبائن في مجلد خاص (`data/uploads/`) خارج `public/` ولا يمكن تنزيلها إلا من قبل المدير أو الموظف المسجّل دخوله.

## 2. ربط بوت Telegram للإشعارات التلقائية
1. افتح `@BotFather` في تيليجرام وأنشئ بوتاً جديداً عبر `/newbot` وانسخ رمز `BOT_TOKEN`.
2. أضف البوت إلى مجموعة المكتب أو أرسل له رسالة مباشرة، ثم احصل على `CHAT_ID`.
3. ضع القيم داخل `.env.local` (أو في متغيرات البيئة على منصة الاستضافة) **وليس** داخل HTML أو JavaScript:
   ```env
   TELEGRAM_BOT_TOKEN=your_bot_token_here
   TELEGRAM_CHAT_ID=your_chat_id_here
   NEXT_PUBLIC_SITE_URL=https://your-domain.example
   ```
4. ادخل إلى لوحة الإدارة ← **الإعدادات والموظفون** ← اضغط **إرسال رسالة اختبار إلى Telegram**.

## 3. الانتقال إلى Supabase (الخطة المجانية)
تم تجهيز مخطط PostgreSQL الكامل مع سياسات الأمان RLS وإعداد Storage buckets الخاصة في:
- [`supabase/schema.sql`](supabase/schema.sql)

خطوات الإعداد:
1. أنشئ مشروعاً مجانياً على Supabase.
2. افتح **SQL Editor** والصق محتوى `supabase/schema.sql` ونفّذه.
3. فعّل **Supabase Auth** وأنشئ حساب المدير، ثم اربطه بجدول `public.users` بصلاحية `admin`.
4. أضف مفاتيح Supabase داخل متغيرات البيئة (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`).

## 4. ملاحظات صريحة حول المجانية وحدود الخطط المجانية
- **لا توجد أي بوابة دفع وهمية**؛ الدفع نقداً داخل المكتب فقط.
- **لا يوجد تفعيل شرائح وهمي**؛ التفعيل يتم رسمياً داخل المكتب فقط.
- **حدود الخطط المجانية**:
  - **SQLite محلياً**: مجاني 100% لكنه يحتاج قرصاً دائماً (Persistent Disk) عند الاستضافة السحابية (مثل VPS أو Railway/Render مع قرص دائم)، وليس مناسباً لبيئة Serverless بدون تخزين دائم.
  - **Supabase Free Tier**: مجاني كبداية لكنه محدود عادةً بمساحة قاعدة بيانات نحو 500MB ومساحة تخزين ملفات نحو 1GB ومعدل نقل بيانات شهري محدود، كما تتوقف المشاريع المجانية مؤقتاً بعد فترة من عدم النشاط. عند زيادة عدد ملفات PDF الكبيرة ستحتاج خطة مدفوعة أو تنظيف الملفات القديمة دورياً.
  - **Vercel Hobby / Cloudflare**: مجانية للاستخدام الشخصي/التجريبي لكنها غير مناسبة لملفات مرفوعة كبيرة جداً أو قرص SQLite محلي؛ للاستخدام التجاري المستمر يُفضّل ربط Supabase أو خادم بقرص دائم مع Vercel/VPS.
  - **Telegram Bot API**: مجاني تماماً.
