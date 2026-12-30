import { formatIQD, ORDER_STATUS_META, PRICING_BASIS_LABELS, PRINT_COLOR_LABELS, PRINT_SIDES_LABELS } from "./format";
import type { OrderRecord } from "./types";

export interface TelegramResult {
  sent: boolean;
  configured: boolean;
  reason?: string;
}

function getTelegramConfig() {
  const token = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
  const chatId = (process.env.TELEGRAM_CHAT_ID || "").trim();
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
  return { token, chatId, siteUrl };
}

export function isTelegramConfigured(): boolean {
  const { token, chatId } = getTelegramConfig();
  return Boolean(token && chatId);
}

function escapeHtml(text: string): string {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

async function sendTelegramMessage(htmlText: string): Promise<TelegramResult> {
  const { token, chatId } = getTelegramConfig();
  if (!token || !chatId) {
    return {
      sent: false,
      configured: false,
      reason: "متغيرات TELEGRAM_BOT_TOKEN و TELEGRAM_CHAT_ID غير مضبوطة بعد في الخادم.",
    };
  }

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: htmlText,
        parse_mode: "HTML",
        disable_web_page_preview: true,
      }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      return {
        sent: false,
        configured: true,
        reason: `فشل إرسال رسالة Telegram (${res.status}): ${body.slice(0, 180)}`,
      };
    }

    return { sent: true, configured: true };
  } catch (err) {
    return {
      sent: false,
      configured: true,
      reason: err instanceof Error ? err.message : "خطأ شبكة أثناء الاتصال بخادم Telegram",
    };
  }
}

export async function notifyNewOrder(order: OrderRecord): Promise<TelegramResult> {
  const { siteUrl } = getTelegramConfig();
  const adminUrl = `${siteUrl}/admin?order=${encodeURIComponent(order.order_number)}`;
  const filesCount = order.files?.length ?? order.files_count ?? 0;

  const lines: string[] = [
    `🆕 <b>طلب جديد — مكتب اليمان للموبايل</b>`,
    `━━━━━━━━━━━━━━━━━━`,
    `🔢 <b>رقم الطلب:</b> <code>${escapeHtml(order.order_number)}</code>`,
    `👤 <b>الزبون:</b> ${escapeHtml(order.customer_name)}`,
    `📞 <b>الهاتف:</b> ${escapeHtml(order.customer_phone)}`,
    `🛠 <b>الخدمة:</b> ${escapeHtml(order.service_name)}`,
  ];

  if (order.order_type === "sim") {
    if (order.sim_company) lines.push(`📡 <b>شركة الاتصال:</b> ${escapeHtml(order.sim_company)}`);
    if (order.sim_type) lines.push(`💳 <b>نوع الشريحة:</b> ${escapeHtml(order.sim_type)}`);
    if (order.sim_service) lines.push(`⚙️ <b>نوع الخدمة:</b> ${escapeHtml(order.sim_service)}`);
    lines.push(`ℹ️ <i>ملاحظة: التفعيل يتم داخل المكتب.</i>`);
  } else {
    lines.push(
      `🎨 <b>الطباعة:</b> ${PRINT_COLOR_LABELS[order.print_color]} | ${PRINT_SIDES_LABELS[order.print_sides]}`
    );
    lines.push(`📄 <b>صفحات الملف:</b> ${order.pages_count} | <b>النسخ:</b> ${order.copies}`);
    lines.push(
      `📑 <b>الأوراق الفعلية:</b> ${order.physical_sheets} (${PRICING_BASIS_LABELS[order.pricing_basis]})`
    );
    lines.push(`📎 <b>عدد الملفات:</b> ${filesCount}`);
  }

  lines.push(
    `💰 <b>السعر الإجمالي:</b> ${order.total_price > 0 ? formatIQD(order.total_price) : "يُحدد داخل المكتب"}`
  );

  if (order.customer_notes) {
    lines.push(`📝 <b>ملاحظات الزبون:</b> ${escapeHtml(order.customer_notes)}`);
  }

  lines.push(`━━━━━━━━━━━━━━━━━━`);
  lines.push(`🔗 <a href="${escapeHtml(adminUrl)}">فتح تفاصيل الطلب في لوحة الإدارة</a>`);

  return sendTelegramMessage(lines.join("\n"));
}

export async function notifyOrderStatusChange(
  order: OrderRecord,
  note?: string
): Promise<TelegramResult> {
  const { siteUrl } = getTelegramConfig();
  const adminUrl = `${siteUrl}/admin?order=${encodeURIComponent(order.order_number)}`;
  const statusLabel = ORDER_STATUS_META[order.status]?.label || order.status;

  const lines = [
    `🔄 <b>تحديث حالة طلب — مكتب اليمان للموبايل</b>`,
    `رقم الطلب: <code>${escapeHtml(order.order_number)}</code>`,
    `الزبون: ${escapeHtml(order.customer_name)} (${escapeHtml(order.customer_phone)})`,
    `الحالة الجديدة: <b>${escapeHtml(statusLabel)}</b>`,
  ];
  if (note?.trim()) {
    lines.push(`ملاحظة: ${escapeHtml(note.trim())}`);
  }
  lines.push(`🔗 <a href="${escapeHtml(adminUrl)}">عرض الطلب</a>`);

  return sendTelegramMessage(lines.join("\n"));
}

export async function sendTelegramTestMessage(): Promise<TelegramResult> {
  return sendTelegramMessage(
    `✅ <b>اختبار الربط ناجح</b>\nتم ربط لوحة تحكم <b>مكتب اليمان للموبايل</b> ببوت Telegram بنجاح.`
  );
}
