-- =====================================================================
-- مكتب اليمان للموبايل — سياسات الأمان Row Level Security (RLS)
-- نفّذ هذا الملف بعد schema.sql داخل Supabase SQL Editor
-- =====================================================================

ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pricing ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_settings ENABLE ROW LEVEL SECURITY;

-- دالة التحقق من صلاحية المدير عبر app_metadata.role = 'admin'
-- لتعيين حسابك كمدير في Supabase نفذ:
-- UPDATE auth.users SET raw_app_meta_data = raw_app_meta_data || '{"role":"admin"}'::jsonb WHERE email = 'admin@alyaman.iq';
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
AS $$
  SELECT COALESCE((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', FALSE);
$$;

-- الخدمات والأسعار والإعدادات العامة: قراءة للجميع، وتعديل للمدير فقط
CREATE POLICY "public_read_services" ON public.services FOR SELECT USING (is_active = TRUE OR public.is_admin());
CREATE POLICY "admin_write_services" ON public.services FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "public_read_pricing" ON public.pricing FOR SELECT USING (TRUE);
CREATE POLICY "admin_write_pricing" ON public.pricing FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "public_read_public_settings" ON public.admin_settings FOR SELECT USING (is_public = TRUE OR public.is_admin());
CREATE POLICY "admin_write_settings" ON public.admin_settings FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- الزبائن والطلبات والملفات والمدفوعات:
-- ممنوع على الزائر قراءة بيانات أو طلبات أو ملفات الآخرين!
-- التتبع الآمن يتم حصراً عبر دالة RPC تطابق رقم الطلب + رقم الهاتف معاً.
CREATE POLICY "admin_all_customers" ON public.customers FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "public_insert_customers" ON public.customers FOR INSERT WITH CHECK (TRUE);

CREATE POLICY "admin_all_orders" ON public.orders FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "public_insert_orders" ON public.orders FOR INSERT WITH CHECK (status IN ('new', 'pending_payment') AND payment_status IN ('unpaid', 'pending'));

CREATE POLICY "admin_all_order_items" ON public.order_items FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "public_insert_order_items" ON public.order_items FOR INSERT WITH CHECK (TRUE);

CREATE POLICY "admin_all_payments" ON public.payments FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "public_insert_pending_payments" ON public.payments FOR INSERT WITH CHECK (status = 'pending');

-- دالة تتبع آمنة ترجع طلباً واحداً فقط عند مطابقة رقم الطلب + الهاتف معاً
CREATE OR REPLACE FUNCTION public.track_order_public(p_order_number TEXT, p_phone TEXT)
RETURNS TABLE (
  order_number TEXT,
  customer_name TEXT,
  service_name TEXT,
  paper_size TEXT,
  print_sides TEXT,
  copies INTEGER,
  total_pages INTEGER,
  physical_sheets INTEGER,
  total_amount INTEGER,
  payment_method TEXT,
  payment_status TEXT,
  status TEXT,
  status_history JSONB,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
)
LANGUAGE SQL
SECURITY DEFINER
AS $$
  SELECT
    o.order_number,
    o.customer_name,
    o.service_name,
    o.paper_size,
    o.print_sides,
    o.copies,
    o.total_pages,
    o.physical_sheets,
    o.total_amount,
    o.payment_method,
    o.payment_status,
    o.status,
    o.status_history,
    o.created_at,
    o.updated_at
  FROM public.orders o
  WHERE UPPER(o.order_number) = UPPER(TRIM(p_order_number))
    AND regexp_replace(o.customer_phone, '\D', '', 'g') = regexp_replace(p_phone, '\D', '', 'g')
  LIMIT 1;
$$;

-- سياسات Supabase Storage للـ bucket الخاص order-files
CREATE POLICY "public_upload_order_files" ON storage.objects
FOR INSERT WITH CHECK (bucket_id = 'order-files');

CREATE POLICY "admin_read_order_files" ON storage.objects
FOR SELECT USING (bucket_id = 'order-files' AND public.is_admin());

CREATE POLICY "admin_delete_order_files" ON storage.objects
FOR DELETE USING (bucket_id = 'order-files' AND public.is_admin());
