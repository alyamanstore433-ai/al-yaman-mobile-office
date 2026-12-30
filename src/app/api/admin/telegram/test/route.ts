import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { sendTelegramTestMessage } from "@/lib/telegram";

export async function POST() {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "صلاحية المدير مطلوبة" }, { status: 403 });

  const result = await sendTelegramTestMessage();
  if (!result.sent) {
    return NextResponse.json(
      {
        ok: false,
        configured: result.configured,
        error: result.reason || "تعذر إرسال رسالة الاختبار.",
      },
      { status: result.configured ? 502 : 400 }
    );
  }
  return NextResponse.json({ ok: true, configured: true });
}
