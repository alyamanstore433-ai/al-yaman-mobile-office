import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import type {
  AdminStats,
  OfficeSettings,
  OfferRecord,
  OrderFileRecord,
  OrderRecord,
  OrderStatus,
  OrderStatusHistoryRecord,
  PaymentRecord,
  PaymentStatus,
  PriceRecord,
  ServiceRecord,
  ServiceWithPrice,
  UserRecord,
  UserRole,
} from "./types";
import { normalizePhone } from "./format";

export const DATA_DIR =
  process.env.DATA_DIR ||
  (process.env.VERCEL ? path.join("/tmp", "alyaman-data") : path.join(process.cwd(), "data"));
const DB_PATH = path.join(DATA_DIR, "alyaman.db");

declare global {
  var __alYamanDb: DatabaseSync | undefined;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function getDb(): DatabaseSync {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!globalThis.__alYamanDb) {
    const db = new DatabaseSync(DB_PATH);
    db.exec("PRAGMA journal_mode = WAL;");
    db.exec("PRAGMA foreign_keys = ON;");
    initSchema(db);
    seedDefaults(db);
    globalThis.__alYamanDb = db;
  }
  return globalThis.__alYamanDb;
}

function initSchema(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'staff' CHECK (role IN ('admin', 'staff')),
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT NOT NULL UNIQUE,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS services (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name_ar TEXT NOT NULL,
      description_ar TEXT NOT NULL DEFAULT '',
      icon_key TEXT NOT NULL DEFAULT 'printer',
      category TEXT NOT NULL DEFAULT 'print' CHECK (category IN ('print', 'sim', 'mobile')),
      requires_files INTEGER NOT NULL DEFAULT 1,
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS prices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      service_id INTEGER NOT NULL UNIQUE REFERENCES services(id) ON DELETE CASCADE,
      label_ar TEXT NOT NULL,
      unit_price_bw INTEGER NOT NULL DEFAULT 0 CHECK (unit_price_bw >= 0),
      unit_price_color INTEGER NOT NULL DEFAULT 0 CHECK (unit_price_color >= 0),
      double_sided_multiplier REAL NOT NULL DEFAULT 1.0,
      pricing_basis TEXT NOT NULL DEFAULT 'per_sheet' CHECK (pricing_basis IN ('per_sheet', 'per_page')),
      extra_fee_default INTEGER NOT NULL DEFAULT 0 CHECK (extra_fee_default >= 0),
      notes_ar TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
      service_id INTEGER NOT NULL REFERENCES services(id) ON DELETE RESTRICT,
      order_type TEXT NOT NULL DEFAULT 'print' CHECK (order_type IN ('print', 'sim', 'mobile')),
      print_type TEXT NOT NULL DEFAULT 'عادي',
      print_color TEXT NOT NULL DEFAULT 'bw' CHECK (print_color IN ('bw', 'color')),
      print_sides TEXT NOT NULL DEFAULT 'single' CHECK (print_sides IN ('single', 'double')),
      copies INTEGER NOT NULL DEFAULT 1 CHECK (copies >= 1),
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
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS order_files (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      original_name TEXT NOT NULL,
      stored_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      file_size INTEGER NOT NULL CHECK (file_size >= 0),
      page_count INTEGER NOT NULL DEFAULT 1 CHECK (page_count >= 0),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
      total_amount INTEGER NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
      deposit_amount INTEGER NOT NULL DEFAULT 0 CHECK (deposit_amount >= 0),
      paid_amount INTEGER NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
      remaining_amount INTEGER NOT NULL DEFAULT 0 CHECK (remaining_amount >= 0),
      payment_method TEXT NOT NULL DEFAULT 'cash_office' CHECK (payment_method IN ('cash_office')),
      payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'partial', 'paid')),
      notes TEXT NOT NULL DEFAULT '',
      recorded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS order_status_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      status TEXT NOT NULL CHECK (status IN ('new', 'under_review', 'accepted', 'in_progress', 'ready', 'delivered', 'cancelled')),
      note TEXT NOT NULL DEFAULT '',
      changed_by_name TEXT NOT NULL DEFAULT 'النظام',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS offers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title_ar TEXT NOT NULL,
      description_ar TEXT NOT NULL DEFAULT '',
      discount_badge TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      expires_at TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_orders_number ON orders(order_number);
    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
    CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers(phone);
    CREATE INDEX IF NOT EXISTS idx_order_files_order ON order_files(order_id);
    CREATE INDEX IF NOT EXISTS idx_history_order ON order_status_history(order_id);
  `);
}

function seedDefaults(db: DatabaseSync) {
  // 1. Admin account
  const adminCount = db.prepare("SELECT COUNT(*) as c FROM users").get() as { c: number };
  if (adminCount.c === 0) {
    const email = (process.env.ADMIN_EMAIL || "admin@alyaman.iq").toLowerCase().trim();
    const password = process.env.ADMIN_PASSWORD || "AlYaman@2026";
    const name = process.env.ADMIN_NAME || "مدير مكتب اليمان";
    db.prepare(
      "INSERT INTO users (name, email, password_hash, role, is_active) VALUES (?, ?, ?, 'admin', 1)"
    ).run(name, email, hashPassword(password));
  }

  // 2. Services & Prices
  const serviceCount = db.prepare("SELECT COUNT(*) as c FROM services").get() as { c: number };
  if (serviceCount.c === 0) {
    const seedServices = [
      {
        slug: "copying",
        name_ar: "الاستنساخ",
        description_ar: "استنساخ واضح وسريع للمستمسكات والوثائق الرسمية والأوراق بدقة عالية.",
        icon_key: "copy",
        category: "print",
        requires_files: 1,
        sort_order: 1,
        bw: 250,
        color: 500,
        basis: "per_sheet",
        note: "السعر الافتراضي: 250 ديناراً للورقة أبيض وأسود.",
      },
      {
        slug: "printing",
        name_ar: "الطباعة",
        description_ar: "طباعة ليزرية عالية الدقة بالألوان أو أبيض وأسود لمختلف القياسات.",
        icon_key: "printer",
        category: "print",
        requires_files: 1,
        sort_order: 2,
        bw: 150,
        color: 500,
        basis: "per_sheet",
        note: "طباعة احترافية للأوراق الرسمية والتصاميم.",
      },
      {
        slug: "booklets",
        name_ar: "سحب الملازم",
        description_ar: "سحب وتغليف الملازم الدراسية والجامعية بأسعار تنافسية وسرعة في الإنجاز.",
        icon_key: "book-open",
        category: "print",
        requires_files: 1,
        sort_order: 3,
        bw: 50,
        color: 150,
        basis: "per_sheet",
        note: "السعر الافتراضي: 50 ديناراً للورقة أبيض وأسود.",
      },
      {
        slug: "photo-print",
        name_ar: "سحب الصور",
        description_ar: "طباعة الصور الشخصية والعائلية على ورق فوتوغرافي أصلي بألوان زاهية.",
        icon_key: "image",
        category: "print",
        requires_files: 1,
        sort_order: 4,
        bw: 500,
        color: 1000,
        basis: "per_sheet",
        note: "سحب صور بجودة استوديو على ورق لماع.",
      },
      {
        slug: "document-print",
        name_ar: "طباعة المستندات",
        description_ar: "طباعة البحوث والتقارير وملفات PDF وJPG مع تنظيم وتسلسل دقيق.",
        icon_key: "file-text",
        category: "print",
        requires_files: 1,
        sort_order: 5,
        bw: 150,
        color: 500,
        basis: "per_sheet",
        note: "مناسب للبحوث الجامعية والمعاملات الرسمية.",
      },
      {
        slug: "sim-cards",
        name_ar: "شرائح الاتصال",
        description_ar: "حجز وطلب شرائح زين وآسياسيل وكورك (يتم التفعيل الرسمي داخل المكتب).",
        icon_key: "smartphone-nfc",
        category: "sim",
        requires_files: 0,
        sort_order: 6,
        bw: 0,
        color: 0,
        basis: "per_sheet",
        note: "تُحدد الكلفة وتُفعَّل الشريحة رسمياً داخل المكتب فقط.",
      },
      {
        slug: "mobile-services",
        name_ar: "خدمات الموبايل الأخرى",
        description_ar: "تحديثات النظام، نقل البيانات، الإكسسوارات الأصلية، وخدمات الهواتف المتنوعة.",
        icon_key: "wrench",
        category: "mobile",
        requires_files: 0,
        sort_order: 7,
        bw: 0,
        color: 0,
        basis: "per_sheet",
        note: "يُحدد السعر داخل المكتب بعد الاطلاع على تفاصيل الطلب.",
      },
    ];

    const insService = db.prepare(
      `INSERT INTO services (slug, name_ar, description_ar, icon_key, category, requires_files, is_active, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?)`
    );
    const insPrice = db.prepare(
      `INSERT INTO prices (service_id, label_ar, unit_price_bw, unit_price_color, double_sided_multiplier, pricing_basis, extra_fee_default, notes_ar, is_active)
       VALUES (?, ?, ?, ?, 1.0, ?, 0, ?, 1)`
    );

    for (const s of seedServices) {
      const info = insService.run(
        s.slug,
        s.name_ar,
        s.description_ar,
        s.icon_key,
        s.category,
        s.requires_files,
        s.sort_order
      );
      insPrice.run(Number(info.lastInsertRowid), s.name_ar, s.bw, s.color, s.basis, s.note);
    }
  }

  // 3. Offers
  const offerCount = db.prepare("SELECT COUNT(*) as c FROM offers").get() as { c: number };
  if (offerCount.c === 0) {
    const insOffer = db.prepare(
      `INSERT INTO offers (title_ar, description_ar, discount_badge, image_url, expires_at, is_active)
       VALUES (?, ?, ?, ?, ?, 1)`
    );
    insOffer.run(
      "باقة سحب الملازم للطلبة",
      "سحب ملازم بجودة ليزرية واضحة بسعر 50 ديناراً للورقة أبيض وأسود مع أولوية التجهيز السريع وتنسيق مرتب.",
      "50 دينار / ورقة",
      "/images/offer-printing.jpg",
      "2027-06-30"
    );
    insOffer.run(
      "تجهيز شرائح الاتصال الجديدة وبدل الفاقد",
      "احجز شريحتك من زين أو آسياسيل أو كورك مسبقاً عبر الموقع واستلمها مفعّلة رسمياً داخل المكتب دون انتظار.",
      "حجز فوري",
      "/images/offer-sim.jpg",
      "2027-06-30"
    );
    insOffer.run(
      "سحب الصور والوثائق بدقة عالية",
      "طباعة الصور الشخصية والمستندات الرسمية على ورق فاخر بألوان ثابتة ووضوح فائق لجميع المعاملات.",
      "دقة عالية",
      "/images/offer-photo.jpg",
      "2027-06-30"
    );
  }

  // 4. Office Settings
  const defaultSettings: OfficeSettings = {
    office_name: "مكتب اليمان للموبايل",
    office_name_en: "AL-YAMAN MOBILE OFFICE",
    tagline: "خدمات الموبايل والطباعة وسحب الملازم وشرائح الاتصال بدقة وسرعة وموثوقية.",
    about_text:
      "يقدّم مكتب اليمان للموبايل في الفلوجة خدمات متكاملة للطلبة والموظفين والمراجعين، تشمل سحب الملازم الدراسية، الاستنساخ والطباعة عالية الجودة، سحب الصور، وحجز شرائح الاتصال مع نظام إلكتروني سهل لإرسال الطلبات ومتابعة حالتها خطوة بخطوة.",
    address: "العراق - محافظة الأنبار - الفلوجة - حي الجولان - مقابل جامع أبي أيوب الأنصاري",
    phone_primary: "07783550599",
    phone_secondary: "07889884555",
    whatsapp_number: "07783550599",
    maps_url:
      "https://www.google.com/maps/search/?api=1&query=%D8%A7%D9%84%D9%81%D9%84%D9%88%D8%AC%D8%A9+%D8%AD%D9%8A+%D8%A7%D9%84%D8%AC%D9%88%D9%84%D8%A7%D9%86+%D8%AC%D8%A7%D9%85%D8%B9+%D8%A7%D8%A8%D9%8A+%D8%A7%D9%8A%D9%88%D8%A8+%D8%A7%D9%84%D8%A7%D9%86%D8%B5%D8%A7%D8%B1%D9%8A",
    working_hours: "يومياً من الساعة 9:00 صباحاً حتى 10:00 مساءً",
    hero_image_url: "/images/office-hero.jpg",
    telegram_notify_status: "1",
  };

  const insSetting = db.prepare(
    "INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)"
  );
  for (const [key, value] of Object.entries(defaultSettings)) {
    insSetting.run(key, value);
  }
}

// =========================================================================
// Settings
// =========================================================================
export function getSettings(): OfficeSettings {
  const db = getDb();
  const rows = db.prepare("SELECT key, value FROM settings").all() as {
    key: string;
    value: string;
  }[];
  const map: Record<string, string> = {};
  for (const r of rows) map[r.key] = r.value;
  return {
    office_name: map.office_name || "مكتب اليمان للموبايل",
    office_name_en: map.office_name_en || "AL-YAMAN MOBILE OFFICE",
    tagline: map.tagline || "",
    about_text: map.about_text || "",
    address: map.address || "",
    phone_primary: map.phone_primary || "07783550599",
    phone_secondary: map.phone_secondary || "07889884555",
    whatsapp_number: map.whatsapp_number || "07783550599",
    maps_url: map.maps_url || "",
    working_hours: map.working_hours || "",
    hero_image_url: map.hero_image_url || "/images/office-hero.jpg",
    telegram_notify_status: map.telegram_notify_status ?? "1",
  };
}

export function updateSettings(updates: Partial<OfficeSettings>) {
  const db = getDb();
  const stmt = db.prepare(
    `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
  );
  for (const [key, value] of Object.entries(updates)) {
    if (typeof value === "string") {
      stmt.run(key, value);
    }
  }
}

// Convert node:sqlite null-prototype row objects into plain JS objects for React Server Components
function plain<T>(row: T): T {
  return { ...row };
}

// =========================================================================
// Services & Prices
// =========================================================================
export function getServicesWithPrices(includeInactive = false): ServiceWithPrice[] {
  const db = getDb();
  const where = includeInactive ? "" : "WHERE s.is_active = 1";
  const services = db
    .prepare(`SELECT * FROM services s ${where} ORDER BY s.sort_order ASC, s.id ASC`)
    .all() as unknown as ServiceRecord[];
  const prices = db.prepare("SELECT * FROM prices").all() as unknown as PriceRecord[];
  const priceMap = new Map<number, PriceRecord>();
  for (const p of prices) priceMap.set(p.service_id, plain(p));

  return services.map((s) => ({
    ...plain(s),
    price: priceMap.get(s.id) || null,
  }));
}

export function getServiceWithPriceById(serviceId: number): ServiceWithPrice | null {
  const db = getDb();
  const service = db
    .prepare("SELECT * FROM services WHERE id = ?")
    .get(serviceId) as unknown as ServiceRecord | undefined;
  if (!service) return null;
  const price = db
    .prepare("SELECT * FROM prices WHERE service_id = ?")
    .get(serviceId) as unknown as PriceRecord | undefined;
  return { ...plain(service), price: price ? plain(price) : null };
}

// =========================================================================
// Offers
// =========================================================================
export function getOffers(onlyActive = false): OfferRecord[] {
  const db = getDb();
  if (onlyActive) {
    const today = new Date().toISOString().slice(0, 10);
    return (
      db
        .prepare(
          `SELECT * FROM offers
           WHERE is_active = 1 AND (expires_at IS NULL OR expires_at = '' OR expires_at >= ?)
           ORDER BY id DESC`
        )
        .all(today) as unknown as OfferRecord[]
    ).map(plain);
  }
  return (
    db.prepare("SELECT * FROM offers ORDER BY id DESC").all() as unknown as OfferRecord[]
  ).map(plain);
}

// =========================================================================
// Users (Auth & Staff Management)
// =========================================================================
export function findUserByEmail(email: string): (UserRecord & { password_hash: string }) | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM users WHERE lower(email) = lower(?)")
    .get(email.trim()) as unknown as (UserRecord & { password_hash: string }) | undefined;
  return row ? plain(row) : null;
}

export function findUserById(id: number): UserRecord | null {
  const db = getDb();
  const row = db
    .prepare("SELECT id, name, email, role, is_active, created_at FROM users WHERE id = ?")
    .get(id) as unknown as UserRecord | undefined;
  return row ? plain(row) : null;
}

export function listUsers(): UserRecord[] {
  const db = getDb();
  return (
    db
      .prepare("SELECT id, name, email, role, is_active, created_at FROM users ORDER BY id ASC")
      .all() as unknown as UserRecord[]
  ).map(plain);
}

export function createUser(input: {
  name: string;
  email: string;
  password: string;
  role: UserRole;
}): UserRecord {
  const db = getDb();
  const info = db
    .prepare(
      "INSERT INTO users (name, email, password_hash, role, is_active) VALUES (?, ?, ?, ?, 1)"
    )
    .run(input.name.trim(), input.email.toLowerCase().trim(), hashPassword(input.password), input.role);
  return findUserById(Number(info.lastInsertRowid))!;
}

// =========================================================================
// Orders, Customers, Files, Payments, History
// =========================================================================
export function upsertCustomer(name: string, rawPhone: string): number {
  const db = getDb();
  const phone = normalizePhone(rawPhone);
  const existing = db
    .prepare("SELECT id FROM customers WHERE phone = ?")
    .get(phone) as { id: number } | undefined;
  if (existing) {
    db.prepare(
      "UPDATE customers SET name = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(name.trim(), existing.id);
    return existing.id;
  }
  const info = db
    .prepare("INSERT INTO customers (name, phone) VALUES (?, ?)")
    .run(name.trim(), phone);
  return Number(info.lastInsertRowid);
}

export function generateOrderNumber(): string {
  const db = getDb();
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  for (let i = 0; i < 10; i++) {
    const rand = crypto.randomInt(1000, 9999);
    const candidate = `YM-${yy}${mm}${dd}-${rand}`;
    const exists = db
      .prepare("SELECT 1 FROM orders WHERE order_number = ?")
      .get(candidate);
    if (!exists) return candidate;
  }
  return `YM-${Date.now().toString().slice(-8)}`;
}

export function computePaymentStatus(
  totalAmount: number,
  paidAmount: number
): PaymentStatus {
  if (totalAmount <= 0 && paidAmount <= 0) return "unpaid";
  if (paidAmount <= 0) return "unpaid";
  if (paidAmount >= totalAmount) return "paid";
  return "partial";
}

function hydrateOrderRow(db: DatabaseSync, row: Record<string, unknown>, includePrivate = true): OrderRecord {
  const id = Number(row.id);
  const files = (
    db
      .prepare("SELECT * FROM order_files WHERE order_id = ? ORDER BY id ASC")
      .all(id) as unknown as OrderFileRecord[]
  ).map(plain);
  const paymentRow = db
    .prepare("SELECT * FROM payments WHERE order_id = ?")
    .get(id) as unknown as PaymentRecord | undefined;
  const history = (
    db
      .prepare("SELECT * FROM order_status_history WHERE order_id = ? ORDER BY id ASC")
      .all(id) as unknown as OrderStatusHistoryRecord[]
  ).map(plain);

  const base = plain(row) as unknown as OrderRecord;
  return {
    ...base,
    internal_notes: includePrivate ? base.internal_notes : "",
    files: includePrivate ? files : files.map((f) => ({ ...f, stored_name: "" })),
    files_count: files.length,
    payment: paymentRow ? plain(paymentRow) : null,
    history,
  };
}

export function getOrderById(id: number, includePrivate = true): OrderRecord | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT o.*, c.name AS customer_name, c.phone AS customer_phone, s.name_ar AS service_name
       FROM orders o
       JOIN customers c ON c.id = o.customer_id
       JOIN services s ON s.id = o.service_id
       WHERE o.id = ?`
    )
    .get(id) as Record<string, unknown> | undefined;
  if (!row) return null;
  return hydrateOrderRow(db, row, includePrivate);
}

export function trackOrderSecure(orderNumber: string, rawPhone: string): OrderRecord | null {
  const db = getDb();
  const phone = normalizePhone(rawPhone);
  const row = db
    .prepare(
      `SELECT o.*, c.name AS customer_name, c.phone AS customer_phone, s.name_ar AS service_name
       FROM orders o
       JOIN customers c ON c.id = o.customer_id
       JOIN services s ON s.id = o.service_id
       WHERE upper(o.order_number) = upper(?) AND c.phone = ?`
    )
    .get(orderNumber.trim(), phone) as Record<string, unknown> | undefined;
  if (!row) return null;
  return hydrateOrderRow(db, row, false);
}

export function listOrders(filters?: {
  search?: string;
  status?: string;
}): OrderRecord[] {
  const db = getDb();
  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (filters?.status && filters.status !== "all") {
    conditions.push("o.status = ?");
    params.push(filters.status);
  }
  if (filters?.search && filters.search.trim()) {
    const q = `%${filters.search.trim()}%`;
    const phoneDigits = normalizePhone(filters.search);
    if (phoneDigits.length >= 3) {
      conditions.push("(o.order_number LIKE ? OR c.name LIKE ? OR c.phone LIKE ?)");
      params.push(q, q, `%${phoneDigits}%`);
    } else {
      conditions.push("(o.order_number LIKE ? OR c.name LIKE ? OR c.phone LIKE ?)");
      params.push(q, q, q);
    }
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const rows = db
    .prepare(
      `SELECT o.*, c.name AS customer_name, c.phone AS customer_phone, s.name_ar AS service_name,
              (SELECT COUNT(*) FROM order_files f WHERE f.order_id = o.id) AS files_count
       FROM orders o
       JOIN customers c ON c.id = o.customer_id
       JOIN services s ON s.id = o.service_id
       ${where}
       ORDER BY o.created_at DESC, o.id DESC`
    )
    .all(...params) as Record<string, unknown>[];

  const paymentStmt = db.prepare("SELECT * FROM payments WHERE order_id = ?");
  return rows.map((row) => {
    const p = paymentStmt.get(Number(row.id)) as unknown as PaymentRecord | undefined;
    return {
      ...(plain(row) as unknown as OrderRecord),
      payment: p ? plain(p) : null,
    };
  });
}

export function getAdminStats(): AdminStats {
  const db = getDb();
  const counts = db
    .prepare(
      `SELECT
        COUNT(*) AS total_orders,
        SUM(CASE WHEN status = 'new' THEN 1 ELSE 0 END) AS new_orders,
        SUM(CASE WHEN status IN ('under_review', 'accepted', 'in_progress') THEN 1 ELSE 0 END) AS in_progress_orders,
        SUM(CASE WHEN status = 'ready' THEN 1 ELSE 0 END) AS ready_orders,
        SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END) AS completed_orders,
        SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled_orders
       FROM orders`
    )
    .get() as Record<string, number | null>;

  const fin = db
    .prepare(
      `SELECT
        COALESCE(SUM(CASE WHEN o.status != 'cancelled' THEN p.paid_amount ELSE 0 END), 0) AS total_revenue,
        COALESCE(SUM(CASE WHEN o.status != 'cancelled' THEN p.remaining_amount ELSE 0 END), 0) AS unpaid_amount
       FROM payments p
       JOIN orders o ON o.id = p.order_id`
    )
    .get() as { total_revenue: number; unpaid_amount: number };

  return {
    total_orders: Number(counts.total_orders || 0),
    new_orders: Number(counts.new_orders || 0),
    in_progress_orders: Number(counts.in_progress_orders || 0),
    ready_orders: Number(counts.ready_orders || 0),
    completed_orders: Number(counts.completed_orders || 0),
    cancelled_orders: Number(counts.cancelled_orders || 0),
    total_revenue: Number(fin.total_revenue || 0),
    unpaid_amount: Number(fin.unpaid_amount || 0),
  };
}

export function addStatusHistory(
  orderId: number,
  status: OrderStatus,
  note: string,
  changedByName: string
) {
  const db = getDb();
  db.prepare(
    `INSERT INTO order_status_history (order_id, status, note, changed_by_name)
     VALUES (?, ?, ?, ?)`
  ).run(orderId, status, note.trim(), changedByName);
}

export function getOrderFileById(fileId: number): OrderFileRecord | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM order_files WHERE id = ?")
    .get(fileId) as unknown as OrderFileRecord | undefined;
  return row ? plain(row) : null;
}
