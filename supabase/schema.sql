-- =====================================================================
-- مكتب اليمان للموبايل — AL-YAMAN MOBILE OFFICE
-- مخطط قاعدة البيانات الكامل لـ Supabase (PostgreSQL) مع سياسات الأمان RLS
-- الجداول: users, customers, orders, order_files, services, prices,
--          payments, order_status_history, offers, settings
-- =====================================================================

-- 1. جدول المستخدمين والإدارة (مرتبط بـ auth.users في Supabase)
CREATE TABLE IF NOT EXISTS public.users (
  id BIGSERIAL PRIMARY KEY,
  auth_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT,
  role TEXT NOT NULL DEFAULT 'staff' CHECK (role IN ('admin', 'staff')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. جدول الزبائن
CREATE TABLE IF NOT EXISTS public.customers (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. جدول الخدمات
CREATE TABLE IF NOT EXISTS public.services (
  id BIGSERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name_ar TEXT NOT NULL,
  description_ar TEXT NOT NULL DEFAULT '',
  icon_key TEXT NOT NULL DEFAULT 'printer',
  category TEXT NOT NULL DEFAULT 'print' CHECK (category IN ('print', 'sim', 'mobile')),
  requires_files BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. جدول الأسعار
CREATE TABLE IF NOT EXISTS public.prices (
  id BIGSERIAL PRIMARY KEY,
  service_id BIGINT NOT NULL UNIQUE REFERENCES public.services(id) ON DELETE CASCADE,
  label_ar TEXT NOT NULL,
  unit_price_bw INTEGER NOT NULL DEFAULT 0 CHECK (unit_price_bw >= 0),
  unit_price_color INTEGER NOT NULL DEFAULT 0 CHECK (unit_price_color >= 0),
  double_sided_multiplier NUMERIC(6,2) NOT NULL DEFAULT 1.00,
  pricing_basis TEXT NOT NULL DEFAULT 'per_sheet' CHECK (pricing_basis IN ('per_sheet', 'per_page')),
  extra_fee_default INTEGER NOT NULL DEFAULT 0 CHECK (extra_fee_default >= 0),
  notes_ar TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. جدول الطلبات
CREATE TABLE IF NOT EXISTS public.orders (
  id BIGSERIAL PRIMARY KEY,
  order_number TEXT NOT NULL UNIQUE,
  customer_id BIGINT NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  service_id BIGINT NOT NULL REFERENCES public.services(id) ON DELETE RESTRICT,
  order_type TEXT NOT NULL DEFAULT 'print' CHECK (order_type IN ('print', 'sim', 'mobile')),
  print_type TEXT NOT NULL DEFAULT 'عادي',
  print_color TEXT NOT NULL DEFAULT 'bw' CHECK (print_color IN ('bw', 'color')),
  print_sides TEXT NOT NULL DEFAULT 'single' CHECK (print_sides IN ('single', 'double')),
  copies INTEGER NOT NULL DEFAULT 1 CHECK (copies >= 1 AND copies <= 1000),
  pages_count INTEGER NOT NULL DEFAULT 0 CHECK (pages_count >= 0),
  physical_sheets INTEGER NOT NULL DEFAULT 0 CHECK (physical_sheets >= 0),
  billable_units INTEGER NOT NULL DEFAULT 0 CHECK (billable_units >= 0),
  pricing_basis TEXT NOT NULL DEFAULT 'per_sheet' CHECK (pricing_basis IN ('per_sheet', 'per_page')),
  unit_price INTEGER NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
  subtotal INTEGER NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  extra_fee INTEGER NOT NULL DEFAULT 0 CHECK (extra_fee >= 0),
  total_price INTEGER NOT NULL DEFAULT 0 CHECK (total_price >= 0),
  sim_company TEXT NOT NULL DEFAULT '',
  sim_type TEXT NOT NULL DEFAULT '',
  sim_service TEXT NOT NULL DEFAULT '',
  customer_notes TEXT NOT NULL DEFAULT '',
  internal_notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'under_review', 'accepted', 'in_progress', 'ready', 'delivered', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. جدول ملفات الطلبات (مخزنة في Bucket خاص غير متاح للعامة)
CREATE TABLE IF NOT EXISTS public.order_files (
  id BIGSERIAL PRIMARY KEY,
  order_id BIGINT NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  original_name TEXT NOT NULL,
  stored_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size BIGINT NOT NULL CHECK (file_size >= 0),
  page_count INTEGER NOT NULL DEFAULT 1 CHECK (page_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. جدول المدفوعات
CREATE TABLE IF NOT EXISTS public.payments (
  id BIGSERIAL PRIMARY KEY,
  order_id BIGINT NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE CASCADE,
  total_amount INTEGER NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  deposit_amount INTEGER NOT NULL DEFAULT 0 CHECK (deposit_amount >= 0),
  paid_amount INTEGER NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  remaining_amount INTEGER NOT NULL DEFAULT 0 CHECK (remaining_amount >= 0),
  payment_method TEXT NOT NULL DEFAULT 'cash_office' CHECK (payment_method IN ('cash_office')),
  payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'partial', 'paid')),
  notes TEXT NOT NULL DEFAULT '',
  recorded_by BIGINT REFERENCES public.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. جدول سجل تغييرات حالة الطلب
CREATE TABLE IF NOT EXISTS public.order_status_history (
  id BIGSERIAL PRIMARY KEY,
  order_id BIGINT NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('new', 'under_review', 'accepted', 'in_progress', 'ready', 'delivered', 'cancelled')),
  note TEXT NOT NULL DEFAULT '',
  changed_by_name TEXT NOT NULL DEFAULT 'النظام',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. جدول العروض والخصومات
CREATE TABLE IF NOT EXISTS public.offers (
  id BIGSERIAL PRIMARY KEY,
  title_ar TEXT NOT NULL,
  description_ar TEXT NOT NULL DEFAULT '',
  discount_badge TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  expires_at DATE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. جدول الإعدادات العامة للمكتب
CREATE TABLE IF NOT EXISTS public.settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- الفهارس لتحسين سرعة البحث والاستعلام
CREATE INDEX IF NOT EXISTS idx_orders_order_number ON public.orders(order_number);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_customers_phone ON public.customers(phone);
CREATE INDEX IF NOT EXISTS idx_order_files_order_id ON public.order_files(order_id);
CREATE INDEX IF NOT EXISTS idx_status_history_order_id ON public.order_status_history(order_id);

-- =====================================================================
-- سياسات الأمان RLS (Row Level Security)
-- =====================================================================
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;

-- دالة مساعدة للتحقق من كون المستخدم مديراً أو موظفاً مصرحاً
CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users
    WHERE auth_id = auth.uid() AND is_active = TRUE AND role IN ('admin', 'staff')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users
    WHERE auth_id = auth.uid() AND is_active = TRUE AND role = 'admin'
  );
$$;

-- قراءة عامة فقط للبيانات المعروضة في الصفحة الرئيسية
CREATE POLICY "public_read_active_services" ON public.services FOR SELECT USING (is_active = TRUE OR public.is_staff());
CREATE POLICY "public_read_active_prices" ON public.prices FOR SELECT USING (is_active = TRUE OR public.is_staff());
CREATE POLICY "public_read_active_offers" ON public.offers FOR SELECT USING (is_active = TRUE OR public.is_staff());
CREATE POLICY "public_read_settings" ON public.settings FOR SELECT USING (TRUE);

-- إدارة الخدمات والأسعار والعروض والإعدادات: للمدير فقط
CREATE POLICY "admin_manage_services" ON public.services FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "admin_manage_prices" ON public.prices FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "admin_manage_offers" ON public.offers FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "admin_manage_settings" ON public.settings FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "admin_manage_users" ON public.users FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- حماية كاملة لبيانات الزبائن والطلبات والملفات والمدفوعات:
-- الزوار يتعاملون فقط عبر واجهة API الخلفية (Service Role) لضمان التحقق من السعر والهاتف
CREATE POLICY "staff_read_customers" ON public.customers FOR SELECT USING (public.is_staff());
CREATE POLICY "staff_manage_customers" ON public.customers FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY "staff_read_orders" ON public.orders FOR SELECT USING (public.is_staff());
CREATE POLICY "staff_update_orders" ON public.orders FOR UPDATE USING (public.is_staff()) WITH CHECK (public.is_staff());
CREATE POLICY "admin_delete_orders" ON public.orders FOR DELETE USING (public.is_admin());

CREATE POLICY "staff_read_order_files" ON public.order_files FOR SELECT USING (public.is_staff());
CREATE POLICY "staff_manage_payments" ON public.payments FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());
CREATE POLICY "staff_read_history" ON public.order_status_history FOR SELECT USING (public.is_staff());
CREATE POLICY "staff_insert_history" ON public.order_status_history FOR INSERT WITH CHECK (public.is_staff());

-- إعداد Supabase Storage (نفذ هذا في لوحة SQL أو واجهة Storage)
INSERT INTO storage.buckets (id, name, public)
VALUES ('order-files', 'order-files', FALSE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('office-assets', 'office-assets', TRUE)
ON CONFLICT (id) DO NOTHING;

-- سياسة Storage: ملفات الطلبات خاصة ولا يمكن تحميلها إلا عبر الموظفين/المدير
CREATE POLICY "staff_read_private_order_files" ON storage.objects
FOR SELECT USING (bucket_id = 'order-files' AND public.is_staff());

CREATE POLICY "public_read_office_assets" ON storage.objects
FOR SELECT USING (bucket_id = 'office-assets');

CREATE POLICY "admin_manage_office_assets" ON storage.objects
FOR ALL USING (bucket_id = 'office-assets' AND public.is_admin())
WITH CHECK (bucket_id = 'office-assets' AND public.is_admin());

-- =====================================================================
-- البيانات الأولية (Seed Data)
-- =====================================================================
INSERT INTO public.services (slug, name_ar, description_ar, icon_key, category, requires_files, sort_order) VALUES
  ('copying', 'الاستنساخ', 'استنساخ واضح وسريع للمستمسكات والوثائق الرسمية والأوراق بدقة عالية.', 'copy', 'print', TRUE, 1),
  ('printing', 'الطباعة', 'طباعة ليزرية عالية الدقة بالألوان أو أبيض وأسود لمختلف القياسات.', 'printer', 'print', TRUE, 2),
  ('booklets', 'سحب الملازم', 'سحب وتغليف الملازم الدراسية والجامعية بأسعار تنافسية وسرعة في الإنجاز.', 'book-open', 'print', TRUE, 3),
  ('photo-print', 'سحب الصور', 'طباعة الصور الشخصية والعائلية على ورق فوتوغرافي أصلي بألوان زاهية.', 'image', 'print', TRUE, 4),
  ('document-print', 'طباعة المستندات', 'طباعة البحوث والتقارير وملفات PDF وWord مع تنسيق احترافي.', 'file-text', 'print', TRUE, 5),
  ('sim-cards', 'شرائح الاتصال', 'استقبال طلبات شرائح زين وآسياسيل وكورك (يتم التفعيل رسمياً داخل المكتب).', 'smartphone-nfc', 'sim', FALSE, 6),
  ('mobile-services', 'خدمات الموبايل الأخرى', 'تحديثات النظام، نقل البيانات، الإكسسوارات الأصلية، وخدمات الهواتف المتنوعة.', 'wrench', 'mobile', FALSE, 7)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.prices (service_id, label_ar, unit_price_bw, unit_price_color, pricing_basis, notes_ar)
SELECT id, name_ar,
  CASE slug
    WHEN 'booklets' THEN 50
    WHEN 'copying' THEN 250
    WHEN 'printing' THEN 150
    WHEN 'document-print' THEN 150
    WHEN 'photo-print' THEN 1000
    ELSE 0
  END,
  CASE slug
    WHEN 'booklets' THEN 150
    WHEN 'copying' THEN 500
    WHEN 'printing' THEN 500
    WHEN 'document-print' THEN 500
    WHEN 'photo-print' THEN 1000
    ELSE 0
  END,
  'per_sheet',
  CASE slug
    WHEN 'booklets' THEN 'السعر الافتراضي 50 ديناراً للورقة أبيض وأسود.'
    WHEN 'copying' THEN 'السعر الافتراضي 250 ديناراً للورقة أبيض وأسود.'
    WHEN 'sim-cards' THEN 'تُحدد الكلفة وتُفعَّل الشريحة داخل المكتب فقط.'
    WHEN 'mobile-services' THEN 'تُحدد الكلفة داخل المكتب بعد معاينة الطلب.'
    ELSE ''
  END
FROM public.services
ON CONFLICT (service_id) DO NOTHING;
