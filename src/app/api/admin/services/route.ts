import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin, requireStaff } from "@/lib/auth";
import { getDb, getServicesWithPrices, getServiceWithPriceById } from "@/lib/db";

export const dynamic = "force-dynamic";

const createServiceSchema = z.object({
  name_ar: z.string().trim().min(2, "اسم الخدمة مطلوب").max(120),
  description_ar: z.string().trim().max(500).optional().default(""),
  icon_key: z.string().trim().max(40).optional().default("printer"),
  category: z.enum(["print", "sim", "mobile"]).default("print"),
  requires_files: z.boolean().optional().default(true),
  is_active: z.boolean().optional().default(true),
  sort_order: z.number().int().min(0).max(999).optional().default(10),
  unit_price_bw: z.number().int().min(0).max(10000000).default(0),
  unit_price_color: z.number().int().min(0).max(10000000).default(0),
  double_sided_multiplier: z.number().min(0.1).max(10).optional().default(1),
  pricing_basis: z.enum(["per_sheet", "per_page"]).default("per_sheet"),
  extra_fee_default: z.number().int().min(0).max(10000000).optional().default(0),
  notes_ar: z.string().trim().max(300).optional().default(""),
});

export async function GET() {
  const user = await requireStaff();
  if (!user) return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  return NextResponse.json({ services: getServicesWithPrices(true) });
}

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "صلاحية المدير مطلوبة" }, { status: 403 });

  const body = await req.json().catch(() => null);
  const parsed = createServiceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "بيانات الخدمة غير صحيحة" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const db = getDb();
  const slug = `svc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

  const info = db
    .prepare(
      `INSERT INTO services (slug, name_ar, description_ar, icon_key, category, requires_files, is_active, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      slug,
      d.name_ar,
      d.description_ar,
      d.icon_key,
      d.category,
      d.requires_files ? 1 : 0,
      d.is_active ? 1 : 0,
      d.sort_order
    );

  const serviceId = Number(info.lastInsertRowid);
  db.prepare(
    `INSERT INTO prices (service_id, label_ar, unit_price_bw, unit_price_color, double_sided_multiplier, pricing_basis, extra_fee_default, notes_ar, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`
  ).run(
    serviceId,
    d.name_ar,
    d.unit_price_bw,
    d.unit_price_color,
    d.double_sided_multiplier,
    d.pricing_basis,
    d.extra_fee_default,
    d.notes_ar
  );

  return NextResponse.json({ service: getServiceWithPriceById(serviceId) }, { status: 201 });
}
