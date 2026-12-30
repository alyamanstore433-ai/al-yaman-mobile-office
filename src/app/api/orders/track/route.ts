import { NextResponse } from "next/server";
import { z } from "zod";
import { trackOrderSecure } from "@/lib/db";

const trackSchema = z.object({
  order_number: z.string().trim().min(4, "يرجى إدخال رقم الطلب بشكل صحيح"),
  phone: z.string().trim().min(7, "يرجى إدخال رقم الهاتف المسجل مع الطلب"),
});

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = trackSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "بيانات المتابعة غير مكتملة" },
        { status: 400 }
      );
    }

    const order = trackOrderSecure(parsed.data.order_number, parsed.data.phone);
    if (!order) {
      return NextResponse.json(
        {
          error:
            "لم يتم العثور على طلب يطابق رقم الطلب ورقم الهاتف المدخلين. يرجى التأكد من البيانات.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      order: {
        order_number: order.order_number,
        customer_name: order.customer_name,
        service_name: order.service_name,
        order_type: order.order_type,
        print_type: order.print_type,
        print_color: order.print_color,
        print_sides: order.print_sides,
        copies: order.copies,
        pages_count: order.pages_count,
        physical_sheets: order.physical_sheets,
        billable_units: order.billable_units,
        pricing_basis: order.pricing_basis,
        unit_price: order.unit_price,
        subtotal: order.subtotal,
        extra_fee: order.extra_fee,
        total_price: order.total_price,
        sim_company: order.sim_company,
        sim_type: order.sim_type,
        sim_service: order.sim_service,
        status: order.status,
        created_at: order.created_at,
        updated_at: order.updated_at,
        files_count: order.files_count ?? order.files?.length ?? 0,
        files: (order.files || []).map((f) => ({
          original_name: f.original_name,
          file_size: f.file_size,
          page_count: f.page_count,
        })),
        payment: order.payment
          ? {
              total_amount: order.payment.total_amount,
              deposit_amount: order.payment.deposit_amount,
              paid_amount: order.payment.paid_amount,
              remaining_amount: order.payment.remaining_amount,
              payment_status: order.payment.payment_status,
            }
          : null,
        history: (order.history || []).map((h) => ({
          status: h.status,
          note: h.note,
          created_at: h.created_at,
        })),
      },
    });
  } catch (err) {
    console.error("track order error:", err);
    return NextResponse.json({ error: "تعذر متابعة الطلب حالياً." }, { status: 500 });
  }
}
