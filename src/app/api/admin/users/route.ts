import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { createUser, findUserByEmail, listUsers } from "@/lib/db";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  name: z.string().trim().min(2, "الاسم مطلوب").max(80),
  email: z.string().email("البريد الإلكتروني غير صحيح"),
  password: z.string().min(8, "كلمة المرور يجب أن تكون 8 أحرف على الأقل").max(100),
  role: z.enum(["admin", "staff"]).default("staff"),
});

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "صلاحية المدير مطلوبة" }, { status: 403 });
  return NextResponse.json({ users: listUsers() });
}

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "صلاحية المدير مطلوبة" }, { status: 403 });

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "بيانات المستخدم غير صالحة" },
      { status: 400 }
    );
  }

  if (findUserByEmail(parsed.data.email)) {
    return NextResponse.json(
      { error: "هذا البريد الإلكتروني مسجل مسبقاً." },
      { status: 409 }
    );
  }

  const user = createUser(parsed.data);
  return NextResponse.json({ user }, { status: 201 });
}
