# مكتب اليمان للموبايل — AL-YAMAN MOBILE OFFICE

منصة ويب متكاملة مبنية حصراً بـ **HTML5 + CSS3 + Vanilla JavaScript (ES6+)** بدون أي Framework في الواجهة الأمامية (لا React، لا Next.js، لا Vue، لا Bootstrap، لا Tailwind).

## الصفحات
- `index.html` — الصفحة الرئيسية
- `services.html` — الخدمات
- `order.html` — إنشاء طلب + رفع PDF/صور + PDF.js + فاتورة فورية بالدينار العراقي
- `payment.html` — إتمام الدفع (Mastercard / SuperQi — جاهزة للربط الرسمي بدون دفع وهمي)
- `success.html` — تأكيد الطلب ورقم الطلب الفريد
- `tracking.html` — تتبع الطلب (رقم الطلب + رقم الهاتف)
- `contact.html` — التواصل ومعلومات المكتب
- `admin.html` — لوحة تحكم المدير (12 قسماً + رسوم بيانية Canvas)

## تفعيل قاعدة البيانات السحابية Supabase (مجاني)
1. أنشئ مشروعاً مجانياً على [Supabase](https://supabase.com).
2. نفّذ الملف `database/schema.sql` في **SQL Editor** (ينشئ الجداول الـ 7 + bucket الخاص `order-files` + البيانات الابتدائية وسعر الملازم 50 ديناراً).
3. نفّذ الملف `database/policies.sql` لتفعيل **Row Level Security (RLS)** ودالة التتبع الآمنة `track_order_public`.
4. أنشئ حساب المدير في **Authentication → Users** ثم عيّن صلاحيته من SQL Editor:
   ```sql
   UPDATE auth.users
   SET raw_app_meta_data = COALESCE(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
   WHERE email = 'admin@alyaman.iq';
   ```
5. ضع القيم **العامة فقط** (`SUPABASE_URL` و`SUPABASE_ANON_KEY`) داخل `js/config.js`. لا تضع `SERVICE_ROLE_KEY` في المتصفح أبداً.

## تفعيل بوابة الدفع الرسمية (Mastercard / SuperQi)
- لا توجد عملية دفع وهمية، ولا يتم تخزين أرقام البطاقات أو رمز CVV.
- عند الحصول على بيانات الربط الرسمية من مزود الدفع المعتمد في العراق، أنشئ Endpoint خلفي (مثل Supabase Edge Function) يحتفظ بالمفاتيح السرية، ثم ضع رابطه في `PAYMENT_API_URL` داخل `js/config.js`.

## التشغيل المحلي
```bash
python3 -m http.server 4173
```
ثم افتح `http://localhost:4173`.
