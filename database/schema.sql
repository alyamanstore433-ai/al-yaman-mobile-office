-- =====================================================================
-- مكتب اليمان للموبايل — AL-YAMAN MOBILE OFFICE
-- مخطط قاعدة البيانات لـ Supabase (PostgreSQL)
-- الجداول المطلوبة: orders, order_items, customers, services, pricing, payments, admin_settings
-- =====================================================================

-- 1. جدول الزبائن
CREATE TABLE IF NOT EXISTS public.customers (
  id BIGSERIAL PRIMARY KEY,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. جدول الخدمات
CREATE TABLE IF NOT EXISTS public.services (
  id BIGSERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name_ar TEXT NOT NULL,
  description_ar TEXT NOT NULL DEFAULT '',
  icon_key TEXT NOT NULL DEFAULT 'printer',
  service_type TEXT NOT NULL CHECK (service_type IN ('bw', 'color', 'copy', 'booklet', 'photo', 'other')),
  price_prefix TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. جدول الأسعار (محفوظ في قاعدة البيانات — يبدأ سعر الملازم من 50 دينار للورقة)
CREATE TABLE IF NOT EXISTS public.pricing (
  key TEXT PRIMARY KEY,
  label_ar TEXT NOT NULL,
  amount_iqd INTEGER NOT NULL DEFAULT 0 CHECK (amount_iqd >= 0),
  description_ar TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. جدول الطلبات (يحفظ لقطة السعر النهائي حتى لا يتغير عند تعديل الأسعار مستقبلاً)
CREATE TABLE IF NOT EXISTS public.orders (
  id BIGSERIAL PRIMARY KEY,
  order_number TEXT NOT NULL UNIQUE,
  customer_id BIGINT NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  service_id BIGINT REFERENCES public.services(id) ON DELETE SET NULL,
  service_name TEXT NOT NULL,
  service_type TEXT NOT NULL DEFAULT 'booklet',
  paper_size TEXT NOT NULL DEFAULT 'A4' CHECK (paper_size IN ('A4', 'A3', 'photo')),
  print_sides TEXT NOT NULL DEFAULT 'single' CHECK (print_sides IN ('single', 'double')),
  copies INTEGER NOT NULL DEFAULT 1 CHECK (copies >= 1 AND copies <= 1000),
  page_scope TEXT NOT NULL DEFAULT 'all',
  page_range TEXT NOT NULL DEFAULT '',
  total_pages INTEGER NOT NULL DEFAULT 0 CHECK (total_pages >= 0),
  color_pages INTEGER NOT NULL DEFAULT 0 CHECK (color_pages >= 0),
  physical_sheets INTEGER NOT NULL DEFAULT 0 CHECK (physical_sheets >= 0),
  collate BOOLEAN NOT NULL DEFAULT TRUE,
  staple BOOLEAN NOT NULL DEFAULT FALSE,
  photo_size TEXT NOT NULL DEFAULT '',
  unit_price_snapshot INTEGER NOT NULL DEFAULT 0 CHECK (unit_price_snapshot >= 0),
  print_cost INTEGER NOT NULL DEFAULT 0 CHECK (print_cost >= 0),
  extra_fee INTEGER NOT NULL DEFAULT 0 CHECK (extra_fee >= 0),
  total_amount INTEGER NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  payment_method TEXT NOT NULL DEFAULT 'unselected' CHECK (payment_method IN ('unselected', 'mastercard', 'superqi', 'cash_office')),
  payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'pending', 'paid', 'failed')),
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'pending_payment', 'paid', 'in_progress', 'ready', 'delivered', 'cancelled')),
  customer_notes TEXT NOT NULL DEFAULT '',
  admin_notes TEXT NOT NULL DEFAULT '',
  status_history JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. جدول تفاصيل/ملفات الطلب
CREATE TABLE IF NOT EXISTS public.order_items (
  id BIGSERIAL PRIMARY KEY,
  order_id BIGINT NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  file_path TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size BIGINT NOT NULL CHECK (file_size >= 0),
  pages_count INTEGER NOT NULL DEFAULT 1 CHECK (pages_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. جدول المدفوعات (لا يتم تخزين أرقام البطاقات أو رمز CVV إطلاقاً)
CREATE TABLE IF NOT EXISTS public.payments (
  id BIGSERIAL PRIMARY KEY,
  order_id BIGINT NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  order_number TEXT NOT NULL,
  method TEXT NOT NULL CHECK (method IN ('mastercard', 'superqi', 'cash_office')),
  amount_iqd INTEGER NOT NULL DEFAULT 0 CHECK (amount_iqd >= 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'failed', 'cancelled')),
  provider_reference TEXT NOT NULL DEFAULT '',
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. جدول إعدادات الموقع والمدير
CREATE TABLE IF NOT EXISTS public.admin_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT '',
  is_public BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- الفهارس
CREATE INDEX IF NOT EXISTS idx_orders_number ON public.orders(order_number);
CREATE INDEX IF NOT EXISTS idx_orders_phone ON public.orders(customer_phone);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_payments_order_id ON public.payments(order_id);

-- تخزين الملفات الخاصة (غير متاح للعامة)
INSERT INTO storage.buckets (id, name, public)
VALUES ('order-files', 'order-files', FALSE)
ON CONFLICT (id) DO NOTHING;

-- =====================================================================
-- البيانات الابتدائية (Seed Data)
-- =====================================================================
INSERT INTO public.services (slug, name_ar, description_ar, icon_key, service_type, price_prefix, sort_order) VALUES
  ('bw-print', 'الطباعة أبيض وأسود', 'طباعة ليزرية واضحة وسريعة للمستندات والتقارير والبحوث بدقة عالية.', 'printer', 'bw', 'يبدأ السعر من', 1),
  ('color-print', 'الطباعة الملونة', 'طباعة ألوان حية ودقيقة للعروض التقديمية والمخططات والشهادات.', 'palette', 'color', 'يبدأ السعر من', 2),
  ('copy', 'الاستنساخ', 'استنساخ سريع ونقي للمستمسكات والوثائق الرسمية والأوراق.', 'copy', 'copy', 'يبدأ السعر من', 3),
  ('booklet', 'طباعة الملازم', 'سحب وتنظيم وتدبيس الملازم الدراسية والجامعية بأسعار منافسة.', 'book', 'booklet', '50 IQD للورقة', 4),
  ('photo', 'سحب الصور', 'طباعة الصور الشخصية والعائلية على ورق فوتوغرافي أصلي.', 'image', 'photo', 'يبدأ السعر من', 5),
  ('other', 'خدمات إلكترونية ومكتبية أخرى', 'تنسيق ملفات، استمارات إلكترونية، وخدمات الموبايل والمكتب المتنوعة.', 'layers', 'other', 'حسب الطلب', 6)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.pricing (key, label_ar, amount_iqd, description_ar) VALUES
  ('bw_sheet', 'طباعة أبيض وأسود (للورقة)', 100, 'السعر الافتراضي لورقة A4 أبيض وأسود'),
  ('color_sheet', 'طباعة ملونة (للورقة)', 350, 'السعر الافتراضي لورقة A4 ملون'),
  ('copy_sheet', 'الاستنساخ (للورقة)', 150, 'سعر استنساخ الورقة الواحدة'),
  ('booklet_sheet', 'طباعة الملازم (للورقة)', 50, 'السعر الابتدائي المحدد: 50 دينار عراقي للورقة الواحدة'),
  ('photo_print', 'سحب الصور (للصورة)', 500, 'سعر سحب الصورة الواحدة قياس 10×15'),
  ('paper_a4_surcharge', 'إضافة ورق A4', 0, 'لا توجد رسوم إضافية على ورق A4 القياسي'),
  ('paper_a3_surcharge', 'إضافة ورق A3 (للورقة)', 200, 'فرق سعر ورق A3 الكبير مقارنة بـ A4'),
  ('staple_fee', 'رسوم تدبيس الملازم (لكل نسخة)', 500, 'تدبيس وتنظيم الملزمة الواحدة'),
  ('extra_service_fee', 'رسوم خدمات إضافية افتراضية', 0, 'تُضاف عند الحاجة من لوحة الإدارة')
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.admin_settings (key, value, is_public) VALUES
  ('office_name', 'مكتب اليمان للموبايل', TRUE),
  ('office_name_en', 'AL-YAMAN MOBILE OFFICE', TRUE),
  ('address', 'العراق - محافظة الأنبار - الفلوجة - حي الجولان - مقابل جامع أبي أيوب الأنصاري', TRUE),
  ('phone', '07783550599', TRUE),
  ('phone2', '07889884555', TRUE),
  ('whatsapp', '07783550599', TRUE),
  ('hours', 'يومياً من الساعة 9:00 صباحاً حتى 10:00 مساءً', TRUE),
  ('maps_url', 'https://www.google.com/maps/search/?api=1&query=الفلوجة+حي+الجولان+جامع+ابي+ايوب+الانصاري', TRUE),
  ('payment_gateway_enabled', 'false', TRUE),
  ('payment_gateway_provider', '', FALSE),
  ('telegram_webhook_url', '', FALSE)
ON CONFLICT (key) DO NOTHING;
