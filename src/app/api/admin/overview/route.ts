import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth";
import { getAdminStats } from "@/lib/db";
import { isTelegramConfigured } from "@/lib/telegram";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await requireStaff();
  if (!user) return NextResponse.json({ error: "غير مصرح" }, { status: 401 });

  const stats = getAdminStats();
  return NextResponse.json({
    stats,
    user,
    telegram_configured: isTelegramConfigured(),
  });
}
