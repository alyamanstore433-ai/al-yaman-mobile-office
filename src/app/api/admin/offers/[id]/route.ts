import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { savePublicMediaImage } from "@/lib/storage";
import type { OfferRecord } from "@/lib/types";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "صلاحية المدير مطلوبة" }, { status: 403 });

  const { id } = await context.params;
  const offerId = Number(id);
  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM offers WHERE id = ?")
    .get(offerId) as unknown as OfferRecord | undefined;

  if (!existing) return NextResponse.json({ error: "العرض غير موجود" }, { status: 404 });

  try {
    const contentType = req.headers.get("content-type") || "";
    let titleAr = existing.title_ar;
    let descriptionAr = existing.description_ar;
    let discountBadge = existing.discount_badge;
    let expiresAt = existing.expires_at;
    let isActive = existing.is_active === 1;
    let imageUrl = existing.image_url;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      if (formData.has("title_ar")) titleAr = String(formData.get("title_ar") || "").trim();
      if (formData.has("description_ar"))
        descriptionAr = String(formData.get("description_ar") || "").trim();
      if (formData.has("discount_badge"))
        discountBadge = String(formData.get("discount_badge") || "").trim().slice(0, 40);
      if (formData.has("expires_at")) {
        const val = String(formData.get("expires_at") || "").trim();
        expiresAt = val || null;
      }
      if (formData.has("is_active")) {
        const v = formData.get("is_active");
        isActive = v === "true" || v === "1";
      }
      const file = formData.get("image");
      if (file instanceof File && file.size > 0) {
        imageUrl = await savePublicMediaImage(file);
      }
    } else {
      const body = (await req.json().catch(() => ({}))) as Partial<{
        title_ar: string;
        description_ar: string;
        discount_badge: string;
        expires_at: string | null;
        is_active: boolean;
      }>;
      if (body.title_ar !== undefined) titleAr = body.title_ar.trim();
      if (body.description_ar !== undefined) descriptionAr = body.description_ar.trim();
      if (body.discount_badge !== undefined) discountBadge = body.discount_badge.trim();
      if (body.expires_at !== undefined) expiresAt = body.expires_at || null;
      if (body.is_active !== undefined) isActive = body.is_active;
    }

    db.prepare(
      `UPDATE offers SET
        title_ar = ?, description_ar = ?, discount_badge = ?,
        image_url = ?, expires_at = ?, is_active = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(titleAr, descriptionAr, discountBadge, imageUrl, expiresAt, isActive ? 1 : 0, offerId);

    const updated = db.prepare("SELECT * FROM offers WHERE id = ?").get(offerId);
    return NextResponse.json({ offer: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "تعذر تعديل العرض" },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "صلاحية المدير مطلوبة" }, { status: 403 });

  const { id } = await context.params;
  const db = getDb();
  db.prepare("DELETE FROM offers WHERE id = ?").run(Number(id));
  return NextResponse.json({ ok: true });
}
