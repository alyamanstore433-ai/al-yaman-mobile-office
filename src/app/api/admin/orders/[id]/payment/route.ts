import { NextResponse } from "next/server";
import { z } from "zod";
import { requireStaff } from "@/lib/auth";
import { computePaymentStatus, getDb, getOrderById } from "@/lib/db";

const paymentSchema = z.object({
  total_amount: z.number().int().min(0).max(50000000).optional(),
  deposit_amount: z.number().int().min(0).max(50000000),
  paid_amount: z.number().int().min(0).max(50000000),
  notes: z.string().max(1000).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await requireStaff();
  if (!user) return NextResponse.json({ error: "غير مصرح" }, { status: 401 });

  const { id } = await context.params;
  const orderId = Number(id);
  const order = getOrderById(orderId, true);
  if (!order) return NextResponse.json({ error: "الطلب غير موجود" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const parsed = paymentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "بيانات الدفع غير صالحة" },
      { status: 400 }
    );
  }

  const totalAmount = parsed.data.total_amount ?? order.total_price;
  const depositAmount = parsed.data.deposit_amount;
  const paidAmount = Math.max(parsed.data.paid_amount, depositAmount);
  const remainingAmount = Math.max(0, totalAmount - paidAmount);
  const paymentStatus = computePaymentStatus(totalAmount, paidAmount);

  const db = getDb();
  if (totalAmount !== order.total_price) {
    db.prepare("UPDATE orders SET total_price = ?, updated_at = datetime('now') WHERE id = ?").run(
      totalAmount,
      orderId
    );
  }

  db.prepare(
    `INSERT INTO payments (order_id, total_amount, deposit_amount, paid_amount, remaining_amount, payment_method, payment_status, notes, recorded_by, updated_at)
     VALUES (?, ?, ?, ?, ?, 'cash_office', ?, ?, ?, datetime('now'))
     ON CONFLICT(order_id) DO UPDATE SET
       total_amount = excluded.total_amount,
       deposit_amount = excluded.deposit_amount,
       paid_amount = excluded.paid_amount,
       remaining_amount = excluded.remaining_amount,
       payment_status = excluded.payment_status,
       notes = excluded.notes,
       recorded_by = excluded.recorded_by,
       updated_at = datetime('now')`
  ).run(
    orderId,
    totalAmount,
    depositAmount,
    paidAmount,
    remainingAmount,
    paymentStatus,
    (parsed.data.notes || "").trim(),
    user.id
  );

  return NextResponse.json({ order: getOrderById(orderId, true) });
}
