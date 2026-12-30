import type { OrderStatus, PaymentStatus, PricingBasis, PrintColor, PrintSides } from "./types";

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; badgeClass: string; step: number }
> = {
  new: { label: "طلب جديد", badgeClass: "badge-new", step: 1 },
  under_review: { label: "قيد المراجعة", badgeClass: "badge-review", step: 2 },
  accepted: { label: "تم قبول الطلب", badgeClass: "badge-accepted", step: 3 },
  in_progress: { label: "قيد التنفيذ", badgeClass: "badge-progress", step: 4 },
  ready: { label: "جاهز للاستلام", badgeClass: "badge-ready", step: 5 },
  delivered: { label: "تم التسليم", badgeClass: "badge-delivered", step: 6 },
  cancelled: { label: "ملغي", badgeClass: "badge-cancelled", step: 0 },
};

export const ORDER_STATUS_LIST: OrderStatus[] = [
  "new",
  "under_review",
  "accepted",
  "in_progress",
  "ready",
  "delivered",
  "cancelled",
];

export const PAYMENT_STATUS_META: Record<
  PaymentStatus,
  { label: string; badgeClass: string }
> = {
  unpaid: { label: "غير مدفوع", badgeClass: "badge-cancelled" },
  partial: { label: "مدفوع جزئياً", badgeClass: "badge-review" },
  paid: { label: "مدفوع بالكامل", badgeClass: "badge-ready" },
};

export const PRINT_COLOR_LABELS: Record<PrintColor, string> = {
  bw: "أبيض وأسود",
  color: "ملون",
};

export const PRINT_SIDES_LABELS: Record<PrintSides, string> = {
  single: "وجه واحد",
  double: "وجهين (دبل)",
};

export const PRICING_BASIS_LABELS: Record<PricingBasis, string> = {
  per_sheet: "حسب الورقة الفعلية",
  per_page: "حسب الصفحة المطبوعة",
};

export function formatIQD(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${new Intl.NumberFormat("ar-IQ").format(safe)} دينار`;
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes < 0) return "0 بايت";
  if (bytes < 1024) return `${bytes} بايت`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} ك.ب`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} م.ب`;
}

export function formatDateTimeAr(dateStr: string): string {
  if (!dateStr) return "-";
  const normalized = dateStr.includes("T") ? dateStr : dateStr.replace(" ", "T") + "Z";
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat("ar-IQ", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Baghdad",
  }).format(d);
}

export function formatDateAr(dateStr: string | null): string {
  if (!dateStr) return "مستمر";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat("ar-IQ", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "Asia/Baghdad",
  }).format(d);
}

export function normalizePhone(phone: string): string {
  // Convert Arabic-Indic / Eastern digits to ASCII digits and keep only digits
  const eastern = "٠١٢٣٤٥٦٧٨٩";
  let out = "";
  for (const ch of phone || "") {
    const idx = eastern.indexOf(ch);
    if (idx !== -1) {
      out += String(idx);
    } else if (ch >= "0" && ch <= "9") {
      out += ch;
    }
  }
  return out;
}

export function toWhatsAppUrl(phone: string, text?: string): string {
  let digits = normalizePhone(phone);
  if (digits.startsWith("0")) {
    digits = "964" + digits.slice(1);
  }
  const base = `https://wa.me/${digits}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

export function isValidIraqiPhone(phone: string): boolean {
  const digits = normalizePhone(phone);
  return digits.length >= 10 && digits.length <= 15;
}
