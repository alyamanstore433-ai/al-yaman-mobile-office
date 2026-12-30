import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { getDb, getServiceWithPriceById } from "@/lib/db";

const updateSchema = z.object({
  name_ar: z.string().trim().min(2).max(120).optional(),
  description_ar: z.string().trim().max(500).optional(),
  icon_key: z.string().trim().max(40).optional(),
  category: z.enum(["print", "sim", "mobile"]).optional(),
  requires_files: z.boolean().optional(),
  is_active: z.boolean().optional(),
  sort_order: z.number().int().min(0).max(999).optional(),
  unit_price_bw: z.number().int().min(0).max(10000000).optional(),
  unit_price_color: z.number().int().min(0).max(10000000).optional(),
  double_sided_multiplier: z.number().min(0.1).max(10).optional(),
  pricing_basis: z.enum(["per_sheet", "per_page"]).optional(),
  extra_fee_default: z.number().int().min(0).max(10000000).optional(),
  notes_ar: z.string().trim().max(300).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "صلاحية المدير مطلوبة" }, { status: 403 });

  const { id } = await context.params;
  const serviceId = Number(id);
  const existing = getServiceWithPriceById(serviceId);
  if (!existing) return NextResponse.json({ error: "الخدمة غير موجودة" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "بيانات غير صالحة" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const db = getDb();

  db.prepare(
    `UPDATE services SET
      name_ar = ?, description_ar = ?, icon_key = ?, category = ?,
      requires_files = ?, is_active = ?, sort_order = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    d.name_ar ?? existing.name_ar,
    d.description_ar ?? existing.description_ar,
    d.icon_key ?? existing.icon_key,
    d.category ?? existing.category,
    d.requires_files !== undefined ? (d.requires_files ? 1 : 0) : existing.requires_files,
    d.is_active !== undefined ? (d.is_active ? 1 : 0) : existing.is_active,
    d.sort_order ?? existing.sort_order,
    serviceId
  );

  const p = existing.price;
  db.prepare(
    `INSERT INTO prices (service_id, label_ar, unit_price_bw, unit_price_color, double_sided_multiplier, pricing_basis, extra_fee_default, notes_ar, is_active, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, datetime('now'))
     ON CONFLICT(service_id) DO UPDATE SET
       label_ar = excluded.label_ar,
       unit_price_bw = excluded.unit_price_bw,
       unit_price_color = excluded.unit_price_color,
       double_sided_multiplier = excluded.double_sided_multiplier,
       pricing_basis = excluded.pricing_basis,
       extra_fee_default = excluded.extra_fee_default,
       notes_ar = excluded.notes_ar,
       updated_at = datetime('now')`
  ).run(
    serviceId,
    d.name_ar ?? p?.label_ar ?? existing.name_ar,
    d.unit_price_bw ?? p?.unit_price_bw ?? 0,
    d.unit_price_color ?? p?.unit_price_color ?? 0,
    d.double_sided_multiplier ?? p?.double_sided_multiplier ?? 1,
    d.pricing_basis ?? p?.pricing_basis ?? "per_sheet",
    d.extra_fee_default ?? p?.extra_fee_default ?? 0,
    d.notes_ar ?? p?.notes_ar ?? ""
  );

  return NextResponse.json({ service: getServiceWithPriceById(serviceId) });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "صلاحية المدير مطلوبة" }, { status: 403 });

  const { id } = await context.params;
  const serviceId = Number(id);
  const db = getDb();

  const orderCount = db
    .prepare("SELECT COUNT(*) as c FROM orders WHERE service_id = ?")
    .get(serviceId) as { c: number };

  if (orderCount.c > 0) {
    return NextResponse.json(
      {
        error:
          "لا يمكن حذف هذه الخدمة لأنها مرتبطة بطلبات سابقة. يمكنك إخفاؤها بدلاً من حذفها.",
      },
      { status: 400 }
    );
  }

  db.prepare("DELETE FROM services WHERE id = ?").run(serviceId);
  return NextResponse.json({ ok: true });
}
