import { NextResponse } from "next/server";
import { requireAdmin, requireStaff } from "@/lib/auth";
import { getSettings, updateSettings } from "@/lib/db";
import { savePublicMediaImage } from "@/lib/storage";
import { isTelegramConfigured } from "@/lib/telegram";
import type { OfficeSettings } from "@/lib/types";

export const dynamic = "force-dynamic";

const EDITABLE_KEYS: (keyof OfficeSettings)[] = [
  "office_name",
  "office_name_en",
  "tagline",
  "about_text",
  "address",
  "phone_primary",
  "phone_secondary",
  "whatsapp_number",
  "maps_url",
  "working_hours",
  "hero_image_url",
  "telegram_notify_status",
];

export async function GET() {
  const user = await requireStaff();
  if (!user) return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  return NextResponse.json({
    settings: getSettings(),
    telegram_configured: isTelegramConfigured(),
  });
}

export async function PATCH(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "صلاحية المدير مطلوبة" }, { status: 403 });

  try {
    const contentType = req.headers.get("content-type") || "";
    const updates: Partial<OfficeSettings> = {};

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      for (const key of EDITABLE_KEYS) {
        if (formData.has(key)) {
          updates[key] = String(formData.get(key) || "").trim();
        }
      }
      const heroFile = formData.get("hero_image");
      if (heroFile instanceof File && heroFile.size > 0) {
        updates.hero_image_url = await savePublicMediaImage(heroFile);
      }
    } else {
      const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
      for (const key of EDITABLE_KEYS) {
        if (typeof body[key] === "string") {
          updates[key] = (body[key] as string).trim();
        }
      }
    }

    updateSettings(updates);
    return NextResponse.json({ settings: getSettings() });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "تعذر حفظ الإعدادات" },
      { status: 400 }
    );
  }
}
