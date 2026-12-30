import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin, requireStaff } from "@/lib/auth";
import {
  addStatusHistory,
  computePaymentStatus,
  getDb,
  getOrderById,
  getServiceWithPriceById,
  getSettings,
} from "@/lib/db";
import { calculateOrderPrice } from "@/lib/pricing";
import { deletePrivateOrderFile } from "@/lib/storage";
import { notifyOrderStatusChange } from "@/lib/telegram";
import type { OrderStatus, PrintColor, PrintSides } from "@/lib/types";

export const dynamic = "force-dynamic";

const updateSchema = z.object({
  status: z
    .enum(["new", "under_review", "accepted", "in_progress", "ready", "delivered", "cancelled"])
    .optional(),
  status_note: z.string().max(500).optional(),
  internal_notes: z.string().max(2000).optional(),
  customer_notes: z.string().max(1000).optional(),
  print_type: z.string().max(60).optional(),
  print_color: z.enum(["bw", "color"]).optional(),
  print_sides: z.enum(["single", "double"]).optional(),
  copies: z.number().int().min(1).max(1000).optional(),
  pages_count: z.number().int().min(0).max(50000).optional(),
  extra_fee: z.number().int().min(0).max(10000000).optional(),
  total_price_override: z.number().int().min(0).max(50000000).optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await requireStaff();
  if (!user) return NextResponse.json({ error: "غير مصرح" }, { status: 401 });

  const { id } = await context.params;
  const order = getOrderById(Number(id), true);
  if (!order) return NextResponse.json({ error: "الطلب غير موجود" }, { status: 404 });

  return NextResponse.json({ order });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await requireStaff();
  if (!user) return NextResponse.json({ error: "غير مصرح" }, { status: 401 });

  const { id } = await context.params;
  const orderId = Number(id);
  const existing = getOrderById(orderId, true);
  if (!existing) return NextResponse.json({ error: "الطلب غير موجود" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "بيانات التحديث غير صالحة" },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const db = getDb();

  const nextColor: PrintColor = data.print_color ?? existing.print_color;
  const nextSides: PrintSides = data.print_sides ?? existing.print_sides;
  const nextCopies = data.copies ?? existing.copies;
  const nextPages = data.pages_count ?? existing.pages_count;
  const nextExtraFee = data.extra_fee ?? existing.extra_fee;
  const nextPrintType = data.print_type ?? existing.print_type;
  const nextCustomerNotes = data.customer_notes ?? existing.customer_notes;
  const nextInternalNotes = data.internal_notes ?? existing.internal_notes;
  const nextStatus: OrderStatus = data.status ?? existing.status;

  let physicalSheets = existing.physical_sheets;
  let billableUnits = existing.billable_units;
  let pricingBasis = existing.pricing_basis;
  let unitPrice = existing.unit_price;
  let subtotal = existing.subtotal;
  let totalPrice = existing.total_price;

  const shouldRecalc =
    data.print_color !== undefined ||
    data.print_sides !== undefined ||
    data.copies !== undefined ||
    data.pages_count !== undefined ||
    data.extra_fee !== undefined;

  if (data.total_price_override !== undefined) {
    totalPrice = data.total_price_override;
    subtotal = Math.max(0, totalPrice - nextExtraFee);
  } else if (shouldRecalc && existing.order_type === "print") {
    const svc = getServiceWithPriceById(existing.service_id);
    const calc = calculateOrderPrice({
      priceRule: svc?.price,
      filePages: nextPages,
      copies: nextCopies,
      printColor: nextColor,
      printSides: nextSides,
      extraFeeOverride: nextExtraFee,
    });
    physicalSheets = calc.totalPhysicalSheets;
    billableUnits = calc.billableUnits;
    pricingBasis = calc.pricingBasis;
    unitPrice = calc.unitPrice;
    subtotal = calc.subtotal;
    totalPrice = calc.totalPrice;
  } else if (data.extra_fee !== undefined) {
    totalPrice = subtotal + nextExtraFee;
  }

  db.prepare(
    `UPDATE orders SET
      status = ?, print_type = ?, print_color = ?, print_sides = ?,
      copies = ?, pages_count = ?, physical_sheets = ?, billable_units = ?,
      pricing_basis = ?, unit_price = ?, subtotal = ?, extra_fee = ?, total_price = ?,
      customer_notes = ?, internal_notes = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    nextStatus,
    nextPrintType,
    nextColor,
    nextSides,
    nextCopies,
    nextPages,
    physicalSheets,
    billableUnits,
    pricingBasis,
    unitPrice,
    subtotal,
    nextExtraFee,
    totalPrice,
    nextCustomerNotes,
    nextInternalNotes,
    orderId
  );

  // Sync payment total_amount and remaining_amount automatically
  const payment = existing.payment;
  if (payment) {
    const remaining = Math.max(0, totalPrice - payment.paid_amount);
    const payStatus = computePaymentStatus(totalPrice, payment.paid_amount);
    db.prepare(
      `UPDATE payments SET
        total_amount = ?, remaining_amount = ?, payment_status = ?, updated_at = datetime('now')
       WHERE order_id = ?`
    ).run(totalPrice, remaining, payStatus, orderId);
  }

  const statusChanged = nextStatus !== existing.status;
  if (statusChanged) {
    addStatusHistory(orderId, nextStatus, data.status_note || "", user.name);
  }

  const updated = getOrderById(orderId, true)!;
  if (statusChanged) {
    const settings = getSettings();
    if (settings.telegram_notify_status === "1") {
      await notifyOrderStatusChange(updated, data.status_note);
    }
  }

  return NextResponse.json({ order: updated });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "حذف الطلبات متاح للمدير فقط" }, { status: 403 });
  }

  const { id } = await context.params;
  const orderId = Number(id);
  const existing = getOrderById(orderId, true);
  if (!existing) return NextResponse.json({ error: "الطلب غير موجود" }, { status: 404 });

  // Delete physical private files first
  for (const file of existing.files || []) {
    deletePrivateOrderFile(file.stored_name);
  }

  const db = getDb();
  db.prepare("DELETE FROM orders WHERE id = ?").run(orderId);
  return NextResponse.json({ ok: true });
}
