import { NextResponse } from "next/server";
import { requireAdmin, requireStaff } from "@/lib/auth";
import { getDb, getOffers } from "@/lib/db";
import { savePublicMediaImage } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await requireStaff();
  if (!user) return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  return NextResponse.json({ offers: getOffers(false) });
}

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "صلاحية المدير مطلوبة" }, { status: 403 });

  try {
    const formData = await req.formData();
    const titleAr = String(formData.get("title_ar") || "").trim();
    const descriptionAr = String(formData.get("description_ar") || "").trim();
    const discountBadge = String(formData.get("discount_badge") || "").trim().slice(0, 40);
    const expiresAt = String(formData.get("expires_at") || "").trim() || null;
    const isActive = formData.get("is_active") !== "false" && formData.get("is_active") !== "0";
    let imageUrl = String(formData.get("image_url") || "").trim();

    if (titleAr.length < 2) {
      return NextResponse.json({ error: "عنوان العرض مطلوب" }, { status: 400 });
    }

    const file = formData.get("image");
    if (file instanceof File && file.size > 0) {
      imageUrl = await savePublicMediaImage(file);
    }
    if (!imageUrl) {
      imageUrl = "/images/offer-printing.jpg";
    }

    const db = getDb();
    const info = db
      .prepare(
        `INSERT INTO offers (title_ar, description_ar, discount_badge, image_url, expires_at, is_active)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(titleAr, descriptionAr, discountBadge, imageUrl, expiresAt, isActive ? 1 : 0);

    const created = db
      .prepare("SELECT * FROM offers WHERE id = ?")
      .get(Number(info.lastInsertRowid));

    return NextResponse.json({ offer: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "تعذر حفظ العرض" },
      { status: 400 }
    );
  }
}
