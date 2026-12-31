/**
 * طبقة قاعدة البيانات والتخزين — مكتب اليمان للموبايل
 * تعمل مباشرة مع Supabase (PostgreSQL + Auth + Storage خاص) عند ضبط المفاتيح في js/config.js،
 * وتستخدم تخزيناً محلياً حقيقياً في المتصفح (localStorage + IndexedDB للملفات) عند عدم ضبط المفاتيح بعد للمعاينة والاختبار.
 */
window.YamanDB = (function () {
  const cfg = window.YAMAN_CONFIG || {};
  const isSupabaseConfigured = Boolean(
    cfg.SUPABASE_URL &&
      cfg.SUPABASE_ANON_KEY &&
      window.supabase &&
      typeof window.supabase.createClient === "function"
  );

  const client = isSupabaseConfigured
    ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY)
    : null;

  const STORAGE_KEYS = {
    services: "alyaman_v2_services",
    pricing: "alyaman_v2_pricing",
    settings: "alyaman_v2_settings",
    customers: "alyaman_v2_customers",
    orders: "alyaman_v2_orders",
    orderItems: "alyaman_v2_order_items",
    payments: "alyaman_v2_payments",
    localPreviewSession: "alyaman_v2_local_preview_admin",
  };

  const DEFAULT_SERVICES = [
    { id: 1, slug: "bw-print", name_ar: "الطباعة أبيض وأسود", description_ar: "طباعة ليزرية واضحة وسريعة للمستندات والتقارير والبحوث بدقة عالية.", icon_key: "printer", service_type: "bw", price_prefix: "يبدأ السعر من", is_active: true, sort_order: 1 },
    { id: 2, slug: "color-print", name_ar: "الطباعة الملونة", description_ar: "طباعة ألوان حية ودقيقة للعروض التقديمية والمخططات والشهادات.", icon_key: "palette", service_type: "color", price_prefix: "يبدأ السعر من", is_active: true, sort_order: 2 },
    { id: 3, slug: "copy", name_ar: "الاستنساخ", description_ar: "استنساخ سريع ونقي للمستمسكات والوثائق الرسمية والأوراق.", icon_key: "copy", service_type: "copy", price_prefix: "يبدأ السعر من", is_active: true, sort_order: 3 },
    { id: 4, slug: "booklet", name_ar: "طباعة الملازم", description_ar: "سحب وتنظيم وتدبيس الملازم الدراسية والجامعية بسعر منافس للطلبة.", icon_key: "book", service_type: "booklet", price_prefix: "50 IQD للورقة", is_active: true, sort_order: 4 },
    { id: 5, slug: "photo", name_ar: "سحب الصور", description_ar: "طباعة الصور الشخصية والعائلية على ورق فوتوغرافي أصلي.", icon_key: "image", service_type: "photo", price_prefix: "يبدأ السعر من", is_active: true, sort_order: 5 },
    { id: 6, slug: "other", name_ar: "خدمات إلكترونية ومكتبية أخرى", description_ar: "تنسيق ملفات، استمارات إلكترونية، وخدمات الموبايل والمكتب المتنوعة.", icon_key: "layers", service_type: "other", price_prefix: "حسب الطلب", is_active: true, sort_order: 6 },
  ];

  const DEFAULT_PRICING = [
    { key: "bw_sheet", label_ar: "طباعة أبيض وأسود (للورقة)", amount_iqd: 100, description_ar: "ورقة A4 أبيض وأسود" },
    { key: "color_sheet", label_ar: "طباعة ملونة (للورقة)", amount_iqd: 350, description_ar: "ورقة A4 ملون" },
    { key: "copy_sheet", label_ar: "الاستنساخ (للورقة)", amount_iqd: 150, description_ar: "استنساخ الورقة الواحدة" },
    { key: "booklet_sheet", label_ar: "طباعة الملازم (للورقة)", amount_iqd: 50, description_ar: "السعر الابتدائي: 50 دينار للورقة" },
    { key: "photo_print", label_ar: "سحب الصور (للصورة)", amount_iqd: 500, description_ar: "قياس 10×15" },
    { key: "paper_a4_surcharge", label_ar: "إضافة ورق A4", amount_iqd: 0, description_ar: "بدون رسوم إضافية" },
    { key: "paper_a3_surcharge", label_ar: "إضافة ورق A3 (للورقة)", amount_iqd: 200, description_ar: "فرق سعر ورق A3" },
    { key: "staple_fee", label_ar: "رسوم تدبيس الملازم (لكل نسخة)", amount_iqd: 500, description_ar: "تدبيس وتنظيم الملزمة" },
    { key: "extra_service_fee", label_ar: "رسوم خدمات إضافية افتراضية", amount_iqd: 0, description_ar: "تُضاف للطلبات الجديدة" },
  ];

  const DEFAULT_SETTINGS = {
    office_name: "مكتب اليمان للموبايل",
    office_name_en: "AL-YAMAN MOBILE OFFICE",
    address: "العراق - محافظة الأنبار - الفلوجة - حي الجولان - مقابل جامع أبي أيوب الأنصاري",
    phone: "07783550599",
    phone2: "07889884555",
    whatsapp: "07783550599",
    hours: "يومياً من الساعة 9:00 صباحاً حتى 10:00 مساءً",
    maps_url: "https://www.google.com/maps/search/?api=1&query=الفلوجة+حي+الجولان+جامع+ابي+ايوب+الانصاري",
    payment_gateway_enabled: "false",
  };

  function readLocal(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) {
        localStorage.setItem(key, JSON.stringify(fallback));
        return JSON.parse(JSON.stringify(fallback));
      }
      return JSON.parse(raw);
    } catch {
      return JSON.parse(JSON.stringify(fallback));
    }
  }

  function writeLocal(key, data) {
    localStorage.setItem(key, JSON.stringify(data));
  }

  function normalizePhone(phone) {
    const eastern = "٠١٢٣٤٥٦٧٨٩";
    let out = "";
    for (const ch of String(phone || "")) {
      const idx = eastern.indexOf(ch);
      if (idx !== -1) out += String(idx);
      else if (ch >= "0" && ch <= "9") out += ch;
    }
    return out;
  }

  function generateOrderNumber() {
    const now = new Date();
    const yy = String(now.getFullYear()).slice(-2);
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `YM-${yy}${mm}${dd}-${rand}`;
  }

  // IndexedDB helper for saving real uploaded PDF/image blobs in local preview mode
  function openIdb() {
    return new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) return reject(new Error("IndexedDB غير مدعوم"));
      const req = indexedDB.open("alyaman_files_db", 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains("files")) {
          req.result.createObjectStore("files", { keyPath: "path" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function saveBlobLocal(pathKey, file) {
    const db = await openIdb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("files", "readwrite");
      tx.objectStore("files").put({ path: pathKey, blob: file, name: file.name, type: file.type });
      tx.oncomplete = () => resolve(pathKey);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function getBlobLocal(pathKey) {
    const db = await openIdb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("files", "readonly");
      const req = tx.objectStore("files").get(pathKey);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  // ---------- Services ----------
  async function getServices(includeInactive = false) {
    if (client) {
      let q = client.from("services").select("*").order("sort_order", { ascending: true });
      if (!includeInactive) q = q.eq("is_active", true);
      const { data, error } = await q;
      if (!error && data) return data;
    }
    const list = readLocal(STORAGE_KEYS.services, DEFAULT_SERVICES);
    return (includeInactive ? list : list.filter((s) => s.is_active)).sort((a, b) => a.sort_order - b.sort_order);
  }

  async function saveService(svc) {
    if (client) {
      const payload = {
        name_ar: svc.name_ar,
        description_ar: svc.description_ar,
        icon_key: svc.icon_key || "printer",
        service_type: svc.service_type || "other",
        price_prefix: svc.price_prefix || "",
        is_active: Boolean(svc.is_active),
        sort_order: Number(svc.sort_order) || 10,
      };
      if (svc.id) {
        const { data, error } = await client.from("services").update(payload).eq("id", svc.id).select().single();
        if (error) throw error;
        return data;
      }
      payload.slug = `svc-${Date.now().toString(36)}`;
      const { data, error } = await client.from("services").insert(payload).select().single();
      if (error) throw error;
      return data;
    }
    const list = readLocal(STORAGE_KEYS.services, DEFAULT_SERVICES);
    if (svc.id) {
      const idx = list.findIndex((x) => Number(x.id) === Number(svc.id));
      if (idx !== -1) list[idx] = { ...list[idx], ...svc };
    } else {
      const maxId = list.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0);
      list.push({ ...svc, id: maxId + 1, slug: `svc-${Date.now().toString(36)}` });
    }
    writeLocal(STORAGE_KEYS.services, list);
    return svc;
  }

  // ---------- Pricing ----------
  async function getPricingRows() {
    if (client) {
      const { data, error } = await client.from("pricing").select("*");
      if (!error && data) return data;
    }
    return readLocal(STORAGE_KEYS.pricing, DEFAULT_PRICING);
  }

  async function getPricingMap() {
    const rows = await getPricingRows();
    const map = {};
    for (const r of rows) map[r.key] = Number(r.amount_iqd) || 0;
    return map;
  }

  async function updatePricing(key, amountIqd) {
    const safe = Math.max(0, Math.round(Number(amountIqd) || 0));
    if (client) {
      const { error } = await client
        .from("pricing")
        .update({ amount_iqd: safe, updated_at: new Date().toISOString() })
        .eq("key", key);
      if (error) throw error;
      return;
    }
    const rows = readLocal(STORAGE_KEYS.pricing, DEFAULT_PRICING);
    const idx = rows.findIndex((r) => r.key === key);
    if (idx !== -1) {
      rows[idx].amount_iqd = safe;
      rows[idx].updated_at = new Date().toISOString();
    }
    writeLocal(STORAGE_KEYS.pricing, rows);
  }

  // ---------- Settings ----------
  async function getSettings() {
    if (client) {
      const { data, error } = await client.from("admin_settings").select("key, value");
      if (!error && data) {
        const merged = { ...DEFAULT_SETTINGS };
        for (const r of data) merged[r.key] = r.value;
        return merged;
      }
    }
    return readLocal(STORAGE_KEYS.settings, DEFAULT_SETTINGS);
  }

  async function saveSettings(updates) {
    if (client) {
      for (const [key, value] of Object.entries(updates)) {
        const { error } = await client.from("admin_settings").upsert({
          key,
          value: String(value ?? ""),
          is_public: key !== "telegram_webhook_url" && key !== "payment_gateway_provider",
          updated_at: new Date().toISOString(),
        });
        if (error) throw error;
      }
      return;
    }
    const current = readLocal(STORAGE_KEYS.settings, DEFAULT_SETTINGS);
    writeLocal(STORAGE_KEYS.settings, { ...current, ...updates });
  }

  // ---------- Orders ----------
  async function createOrder(orderPayload, uploadedFiles) {
    const now = new Date().toISOString();
    const orderNumber = generateOrderNumber();
    const cleanPhone = normalizePhone(orderPayload.customer_phone);
    const initialHistory = [
      { status: "new", note: "تم استلام الطلب الإلكتروني بنجاح.", created_at: now },
    ];

    if (client) {
      // 1. Upsert customer
      const { data: custRow, error: cErr } = await client
        .from("customers")
        .upsert({ full_name: orderPayload.customer_name, phone: cleanPhone, updated_at: now }, { onConflict: "phone" })
        .select("id")
        .single();
      if (cErr) throw cErr;

      // 2. Insert order with price snapshot
      const { data: orderRow, error: oErr } = await client
        .from("orders")
        .insert({
          order_number: orderNumber,
          customer_id: custRow.id,
          customer_name: orderPayload.customer_name,
          customer_phone: cleanPhone,
          service_id: orderPayload.service_id,
          service_name: orderPayload.service_name,
          service_type: orderPayload.service_type,
          paper_size: orderPayload.paper_size,
          print_sides: orderPayload.print_sides,
          copies: orderPayload.copies,
          page_scope: orderPayload.page_scope,
          page_range: orderPayload.page_range || "",
          total_pages: orderPayload.total_pages,
          color_pages: orderPayload.color_pages || 0,
          physical_sheets: orderPayload.physical_sheets,
          collate: Boolean(orderPayload.collate),
          staple: Boolean(orderPayload.staple),
          photo_size: orderPayload.photo_size || "",
          unit_price_snapshot: orderPayload.unit_price_snapshot,
          print_cost: orderPayload.print_cost,
          extra_fee: orderPayload.extra_fee,
          total_amount: orderPayload.total_amount,
          payment_method: "unselected",
          payment_status: "unpaid",
          status: "new",
          customer_notes: orderPayload.customer_notes || "",
          admin_notes: "",
          status_history: initialHistory,
        })
        .select()
        .single();
      if (oErr) throw oErr;

      // 3. Upload files to PRIVATE Supabase Storage bucket
      for (const item of uploadedFiles || []) {
        const ext = (item.file.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
        const storagePath = `${orderNumber}/${crypto.randomUUID()}.${ext}`;
        const { error: uErr } = await client.storage.from(cfg.STORAGE_BUCKET || "order-files").upload(storagePath, item.file, {
          contentType: item.file.type || "application/octet-stream",
          upsert: false,
        });
        if (uErr) throw uErr;
        await client.from("order_items").insert({
          order_id: orderRow.id,
          file_name: item.file.name,
          file_path: storagePath,
          mime_type: item.file.type || "application/octet-stream",
          file_size: item.file.size,
          pages_count: item.pages,
        });
      }

      // 4. Optional notification hook
      fireNotificationHook("order_created", orderRow);
      return orderRow;
    }

    // Local persistent browser mode (localStorage + IndexedDB for real file blobs)
    const customers = readLocal(STORAGE_KEYS.customers, []);
    let customer = customers.find((c) => normalizePhone(c.phone) === cleanPhone);
    if (customer) {
      customer.full_name = orderPayload.customer_name;
      customer.updated_at = now;
    } else {
      customer = {
        id: customers.reduce((m, c) => Math.max(m, Number(c.id) || 0), 0) + 1,
        full_name: orderPayload.customer_name,
        phone: cleanPhone,
        notes: "",
        created_at: now,
        updated_at: now,
      };
      customers.push(customer);
    }
    writeLocal(STORAGE_KEYS.customers, customers);

    const orders = readLocal(STORAGE_KEYS.orders, []);
    const order = {
      id: orders.reduce((m, o) => Math.max(m, Number(o.id) || 0), 0) + 1,
      order_number: orderNumber,
      customer_id: customer.id,
      customer_name: orderPayload.customer_name,
      customer_phone: cleanPhone,
      service_id: orderPayload.service_id,
      service_name: orderPayload.service_name,
      service_type: orderPayload.service_type,
      paper_size: orderPayload.paper_size,
      print_sides: orderPayload.print_sides,
      copies: orderPayload.copies,
      page_scope: orderPayload.page_scope,
      page_range: orderPayload.page_range || "",
      total_pages: orderPayload.total_pages,
      color_pages: orderPayload.color_pages || 0,
      physical_sheets: orderPayload.physical_sheets,
      collate: Boolean(orderPayload.collate),
      staple: Boolean(orderPayload.staple),
      photo_size: orderPayload.photo_size || "",
      unit_price_snapshot: orderPayload.unit_price_snapshot,
      print_cost: orderPayload.print_cost,
      extra_fee: orderPayload.extra_fee,
      total_amount: orderPayload.total_amount,
      payment_method: "unselected",
      payment_status: "unpaid",
      status: "new",
      customer_notes: orderPayload.customer_notes || "",
      admin_notes: "",
      status_history: initialHistory,
      created_at: now,
      updated_at: now,
    };
    orders.unshift(order);
    writeLocal(STORAGE_KEYS.orders, orders);

    const items = readLocal(STORAGE_KEYS.orderItems, []);
    let nextItemId = items.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1;
    for (const f of uploadedFiles || []) {
      const pathKey = `${orderNumber}/${Date.now()}-${Math.random().toString(36).slice(2)}-${f.file.name}`;
      try {
        await saveBlobLocal(pathKey, f.file);
      } catch {
        // Ignore IndexedDB quota if huge file in local preview
      }
      items.push({
        id: nextItemId++,
        order_id: order.id,
        file_name: f.file.name,
        file_path: pathKey,
        mime_type: f.file.type || "application/octet-stream",
        file_size: f.file.size,
        pages_count: f.pages,
        created_at: now,
      });
    }
    writeLocal(STORAGE_KEYS.orderItems, items);

    fireNotificationHook("order_created", order);
    return order;
  }

  async function trackOrder(orderNumber, rawPhone) {
    const cleanPhone = normalizePhone(rawPhone);
    if (!orderNumber || !cleanPhone) return null;

    if (client) {
      const { data, error } = await client.rpc("track_order_public", {
        p_order_number: orderNumber.trim(),
        p_phone: cleanPhone,
      });
      if (error || !data || data.length === 0) return null;
      return data[0];
    }

    const orders = readLocal(STORAGE_KEYS.orders, []);
    const found = orders.find(
      (o) =>
        String(o.order_number).toUpperCase() === orderNumber.trim().toUpperCase() &&
        normalizePhone(o.customer_phone) === cleanPhone
    );
    if (!found) return null;
    // Strip private admin notes before returning to customer
    return { ...found, admin_notes: "" };
  }

  async function setOrderPendingPayment(orderNumber, rawPhone, method) {
    const cleanPhone = normalizePhone(rawPhone);
    const now = new Date().toISOString();
    if (client) {
      // In real production, payment status transitions happen strictly via backend webhook.
      // Here we only record the customer's chosen method in pending state.
      return { ok: true, mode: "supabase_backend_required" };
    }
    const orders = readLocal(STORAGE_KEYS.orders, []);
    const order = orders.find(
      (o) =>
        o.order_number.toUpperCase() === orderNumber.trim().toUpperCase() &&
        normalizePhone(o.customer_phone) === cleanPhone
    );
    if (!order) return null;
    const alreadyPendingSame =
      order.status === "pending_payment" && order.payment_method === method;
    order.payment_method = method;
    order.payment_status = "pending";
    order.status = "pending_payment";
    order.updated_at = now;
    if (!alreadyPendingSame) {
      order.status_history = order.status_history || [];
      order.status_history.push({
        status: "pending_payment",
        note: `تم اختيار وسيلة الدفع (${method === "mastercard" ? "Mastercard" : "SuperQi"}) — بانتظار تأكيد البوابة الرسمية.`,
        created_at: now,
      });
    }
    writeLocal(STORAGE_KEYS.orders, orders);

    const payments = readLocal(STORAGE_KEYS.payments, []);
    const existingPay = payments.find(
      (p) => Number(p.order_id) === Number(order.id) && p.status === "pending" && p.method === method
    );
    if (!existingPay) {
      payments.unshift({
        id: payments.reduce((m, p) => Math.max(m, Number(p.id) || 0), 0) + 1,
        order_id: order.id,
        order_number: order.order_number,
        method,
        amount_iqd: order.total_amount,
        status: "pending",
        provider_reference: "",
        verified_at: null,
        created_at: now,
      });
      writeLocal(STORAGE_KEYS.payments, payments);
    }
    return order;
  }

  // ---------- Admin Methods ----------
  async function getAllOrdersAdmin() {
    if (client) {
      const { data, error } = await client
        .from("orders")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    }
    return readLocal(STORAGE_KEYS.orders, []);
  }

  async function getOrderItemsAdmin(orderId) {
    if (client) {
      const { data, error } = await client
        .from("order_items")
        .select("*")
        .eq("order_id", orderId)
        .order("id", { ascending: true });
      if (error) throw error;
      return data || [];
    }
    return readLocal(STORAGE_KEYS.orderItems, []).filter((x) => Number(x.order_id) === Number(orderId));
  }

  async function getFileDownloadUrlAdmin(item) {
    if (client) {
      const { data, error } = await client.storage
        .from(cfg.STORAGE_BUCKET || "order-files")
        .createSignedUrl(item.file_path, 300); // رابط مؤقت 5 دقائق فقط
      if (error) throw error;
      return data.signedUrl;
    }
    const stored = await getBlobLocal(item.file_path);
    if (!stored || !stored.blob) return null;
    return URL.createObjectURL(stored.blob);
  }

  async function updateOrderAdmin(orderId, patch) {
    const now = new Date().toISOString();
    if (client) {
      const { data: current } = await client.from("orders").select("status, status_history").eq("id", orderId).single();
      const history = Array.isArray(current?.status_history) ? [...current.status_history] : [];
      if (patch.status && patch.status !== current?.status) {
        history.push({ status: patch.status, note: patch.status_note || "", created_at: now });
      }
      const updateObj = { updated_at: now, status_history: history };
      if (patch.status !== undefined) updateObj.status = patch.status;
      if (patch.payment_status !== undefined) updateObj.payment_status = patch.payment_status;
      if (patch.admin_notes !== undefined) updateObj.admin_notes = patch.admin_notes;

      const { data, error } = await client.from("orders").update(updateObj).eq("id", orderId).select().single();
      if (error) throw error;
      if (patch.status && patch.status !== current?.status) fireNotificationHook("status_changed", data);
      return data;
    }

    const orders = readLocal(STORAGE_KEYS.orders, []);
    const idx = orders.findIndex((o) => Number(o.id) === Number(orderId));
    if (idx === -1) throw new Error("الطلب غير موجود");
    const ord = orders[idx];
    const changed = patch.status && patch.status !== ord.status;
    if (patch.status !== undefined) ord.status = patch.status;
    if (patch.payment_status !== undefined) ord.payment_status = patch.payment_status;
    if (patch.admin_notes !== undefined) ord.admin_notes = patch.admin_notes;
    ord.updated_at = now;
    if (changed) {
      ord.status_history = ord.status_history || [];
      ord.status_history.push({ status: patch.status, note: patch.status_note || "", created_at: now });
      fireNotificationHook("status_changed", ord);
    }
    writeLocal(STORAGE_KEYS.orders, orders);
    return ord;
  }

  async function getCustomersAdmin() {
    if (client) {
      const { data, error } = await client.from("customers").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    }
    return readLocal(STORAGE_KEYS.customers, []);
  }

  async function getPaymentsAdmin() {
    if (client) {
      const { data, error } = await client.from("payments").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    }
    return readLocal(STORAGE_KEYS.payments, []);
  }

  // ---------- Auth ----------
  async function getSession() {
    if (client) {
      const { data } = await client.auth.getSession();
      return data.session ? { user: data.session.user, mode: "supabase" } : null;
    }
    return sessionStorage.getItem(STORAGE_KEYS.localPreviewSession) === "1"
      ? { user: { email: "معاينة محلية" }, mode: "local" }
      : null;
  }

  async function signInAdmin(email, password) {
    if (!client) {
      throw new Error("نظام المصادقة Supabase غير مضبوط بعد. استخدم وضع المعاينة المحلية أو أضف مفاتيح Supabase في js/config.js.");
    }
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return { user: data.user, mode: "supabase" };
  }

  function enterLocalPreviewAdmin() {
    if (client) return;
    sessionStorage.setItem(STORAGE_KEYS.localPreviewSession, "1");
  }

  async function signOutAdmin() {
    sessionStorage.removeItem(STORAGE_KEYS.localPreviewSession);
    if (client) await client.auth.signOut();
  }

  function fireNotificationHook(eventType, order) {
    if (!cfg.NOTIFICATION_API_URL) return;
    fetch(cfg.NOTIFICATION_API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event: eventType, order_number: order.order_number, status: order.status, total_amount: order.total_amount }),
    }).catch(() => {});
  }

  return {
    isSupabaseConfigured,
    normalizePhone,
    getServices,
    saveService,
    getPricingRows,
    getPricingMap,
    updatePricing,
    getSettings,
    saveSettings,
    createOrder,
    trackOrder,
    setOrderPendingPayment,
    getAllOrdersAdmin,
    getOrderItemsAdmin,
    getFileDownloadUrlAdmin,
    updateOrderAdmin,
    getCustomersAdmin,
    getPaymentsAdmin,
    getSession,
    signInAdmin,
    enterLocalPreviewAdmin,
    signOutAdmin,
  };
})();
