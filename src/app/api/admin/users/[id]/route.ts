import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { findUserById, getDb } from "@/lib/db";

const patchSchema = z.object({
  role: z.enum(["admin", "staff"]).optional(),
  is_active: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "صلاحية المدير مطلوبة" }, { status: 403 });

  const { id } = await context.params;
  const userId = Number(id);
  const existing = findUserById(userId);
  if (!existing) return NextResponse.json({ error: "المستخدم غير موجود" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "بيانات غير صالحة" }, { status: 400 });
  }

  if (userId === admin.id && parsed.data.is_active === false) {
    return NextResponse.json({ error: "لا يمكنك تعطيل حسابك الحالي." }, { status: 400 });
  }

  const db = getDb();
  db.prepare("UPDATE users SET role = ?, is_active = ? WHERE id = ?").run(
    parsed.data.role ?? existing.role,
    parsed.data.is_active !== undefined ? (parsed.data.is_active ? 1 : 0) : existing.is_active,
    userId
  );

  return NextResponse.json({ user: findUserById(userId) });
}
