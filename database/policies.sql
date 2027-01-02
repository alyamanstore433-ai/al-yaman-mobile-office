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
DROP POLICY IF EXISTS "public_read_services" ON public.services;
DROP POLICY IF EXISTS "admin_write_services" ON public.services;
CREATE POLICY "public_read_services" ON public.services FOR SELECT USING (is_active = TRUE OR public.is_admin());
CREATE POLICY "admin_write_services" ON public.services FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "public_read_pricing" ON public.pricing;
DROP POLICY IF EXISTS "admin_write_pricing" ON public.pricing;
CREATE POLICY "public_read_pricing" ON public.pricing FOR SELECT USING (TRUE);
CREATE POLICY "admin_write_pricing" ON public.pricing FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "public_read_public_settings" ON public.admin_settings;
DROP POLICY IF EXISTS "admin_write_settings" ON public.admin_settings;
CREATE POLICY "public_read_public_settings" ON public.admin_settings FOR SELECT USING (is_public = TRUE OR public.is_admin());
CREATE POLICY "admin_write_settings" ON public.admin_settings FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- الزبائن والطلبات والملفات والمدفوعات:
-- ممنوع على الزائر قراءة بيانات أو طلبات أو ملفات الآخرين!
-- التقديم والتتبع الآمنان يتمان عبر دوال RPC محكومة.
DROP POLICY IF EXISTS "admin_all_customers" ON public.customers;
CREATE POLICY "admin_all_customers" ON public.customers FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "admin_all_orders" ON public.orders;
CREATE POLICY "admin_all_orders" ON public.orders FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "admin_all_order_items" ON public.order_items;
DROP POLICY IF EXISTS "public_insert_order_items" ON public.order_items;
CREATE POLICY "admin_all_order_items" ON public.order_items FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "admin_all_payments" ON public.payments;
CREATE POLICY "admin_all_payments" ON public.payments FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- دالة إنشاء طلب آمنة للزوار بدون فتح قراءة/تعديل جداول الزبائن والطلبات
CREATE OR REPLACE FUNCTION public.create_order_public(
  p_order JSONB,
  p_items JSONB DEFAULT '[]'::jsonb
)
RETURNS TABLE (
  id BIGINT,
  order_number TEXT,
  status TEXT,
  total_amount INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_phone TEXT := regexp_replace(COALESCE(p_order->>'customer_phone', ''), '\D', '', 'g');
  v_name TEXT := TRIM(COALESCE(p_order->>'customer_name', ''));
  v_customer_id BIGINT;
  v_order_id BIGINT;
  v_order_number TEXT;
  v_item JSONB;
BEGIN
  IF length(v_name) < 2 OR length(v_phone) < 10 THEN
    RAISE EXCEPTION 'بيانات الزبون غير صحيحة';
  END IF;

  INSERT INTO public.customers (full_name, phone, updated_at)
  VALUES (v_name, v_phone, NOW())
  ON CONFLICT (phone) DO UPDATE SET full_name = EXCLUDED.full_name, updated_at = NOW()
  RETURNING customers.id INTO v_customer_id;

  v_order_number := 'YM-' || to_char(NOW(), 'YYMMDD') || '-' || lpad((floor(random() * 9000) + 1000)::int::text, 4, '0');

  INSERT INTO public.orders (
    order_number, customer_id, customer_name, customer_phone,
    service_id, service_name, service_type,
    paper_size, print_sides, copies, page_scope, page_range,
    total_pages, color_pages, physical_sheets, collate, staple, photo_size,
    unit_price_snapshot, print_cost, extra_fee, total_amount,
    payment_method, payment_status, status, customer_notes, admin_notes, status_history
  ) VALUES (
    v_order_number, v_customer_id, v_name, v_phone,
    NULLIF(p_order->>'service_id', '')::BIGINT,
    COALESCE(p_order->>'service_name', ''),
    COALESCE(p_order->>'service_type', 'booklet'),
    COALESCE(p_order->>'paper_size', 'A4'),
    CASE WHEN (p_order->>'print_sides') = 'double' THEN 'double' ELSE 'single' END,
    GREATEST(1, COALESCE((p_order->>'copies')::INT, 1)),
    COALESCE(p_order->>'page_scope', 'all'),
    COALESCE(p_order->>'page_range', ''),
    GREATEST(0, COALESCE((p_order->>'total_pages')::INT, 0)),
    GREATEST(0, COALESCE((p_order->>'color_pages')::INT, 0)),
    GREATEST(0, COALESCE((p_order->>'physical_sheets')::INT, 0)),
    COALESCE((p_order->>'collate')::BOOLEAN, TRUE),
    COALESCE((p_order->>'staple')::BOOLEAN, FALSE),
    COALESCE(p_order->>'photo_size', ''),
    GREATEST(0, COALESCE((p_order->>'unit_price_snapshot')::INT, 0)),
    GREATEST(0, COALESCE((p_order->>'print_cost')::INT, 0)),
    GREATEST(0, COALESCE((p_order->>'extra_fee')::INT, 0)),
    GREATEST(0, COALESCE((p_order->>'total_amount')::INT, 0)),
    'unselected', 'unpaid', 'new',
    COALESCE(p_order->>'customer_notes', ''), '',
    jsonb_build_array(jsonb_build_object('status', 'new', 'note', 'تم استلام الطلب الإلكتروني بنجاح.', 'created_at', NOW()))
  ) RETURNING orders.id INTO v_order_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(COALESCE(p_items, '[]'::jsonb)) LOOP
    INSERT INTO public.order_items (order_id, file_name, file_path, mime_type, file_size, pages_count)
    VALUES (
      v_order_id,
      COALESCE(v_item->>'file_name', 'file'),
      COALESCE(v_item->>'file_path', ''),
      COALESCE(v_item->>'mime_type', 'application/octet-stream'),
      GREATEST(0, COALESCE((v_item->>'file_size')::BIGINT, 0)),
      GREATEST(0, COALESCE((v_item->>'pages_count')::INT, 1))
    );
  END LOOP;

  RETURN QUERY SELECT v_order_id, v_order_number, 'new'::TEXT, GREATEST(0, COALESCE((p_order->>'total_amount')::INT, 0));
END;
$$;

-- دالة تسجيل اختيار وسيلة الدفع بحالة pending_payment فقط (لا تجعل الطلب مدفوعاً أبداً!)
CREATE OR REPLACE FUNCTION public.set_order_pending_payment_public(
  p_order_number TEXT,
  p_phone TEXT,
  p_method TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_ord public.orders%ROWTYPE;
  v_phone TEXT := regexp_replace(COALESCE(p_phone, ''), '\D', '', 'g');
  v_method TEXT := CASE WHEN p_method IN ('mastercard', 'superqi', 'cash_office') THEN p_method ELSE 'superqi' END;
BEGIN
  SELECT * INTO v_ord FROM public.orders
  WHERE UPPER(order_number) = UPPER(TRIM(p_order_number))
    AND regexp_replace(customer_phone, '\D', '', 'g') = v_phone
  LIMIT 1;

  IF NOT FOUND THEN RETURN FALSE; END IF;
  IF v_ord.payment_status = 'paid' OR v_ord.status = 'paid' THEN RETURN TRUE; END IF;

  IF v_ord.status <> 'pending_payment' OR v_ord.payment_method <> v_method THEN
    UPDATE public.orders
    SET payment_method = v_method,
        payment_status = 'pending',
        status = 'pending_payment',
        updated_at = NOW(),
        status_history = COALESCE(status_history, '[]'::jsonb) || jsonb_build_array(
          jsonb_build_object('status', 'pending_payment', 'note', 'تم اختيار وسيلة الدفع (' || v_method || ') — بانتظار تأكيد المكتب.', 'created_at', NOW())
        )
    WHERE id = v_ord.id;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.payments WHERE order_id = v_ord.id AND status = 'pending' AND method = v_method) THEN
    INSERT INTO public.payments (order_id, order_number, method, amount_iqd, status)
    VALUES (v_ord.id, v_ord.order_number, v_method, v_ord.total_amount, 'pending');
  END IF;

  RETURN TRUE;
END;
$$;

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
DROP POLICY IF EXISTS "public_upload_order_files" ON storage.objects;
DROP POLICY IF EXISTS "admin_read_order_files" ON storage.objects;
DROP POLICY IF EXISTS "admin_delete_order_files" ON storage.objects;
CREATE POLICY "public_upload_order_files" ON storage.objects
FOR INSERT WITH CHECK (bucket_id = 'order-files');

CREATE POLICY "admin_read_order_files" ON storage.objects
FOR SELECT USING (bucket_id = 'order-files' AND public.is_admin());

CREATE POLICY "admin_delete_order_files" ON storage.objects
FOR DELETE USING (bucket_id = 'order-files' AND public.is_admin());
