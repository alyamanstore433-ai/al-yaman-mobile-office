import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { getOrderById, getSettings } from "@/lib/db";
import {
  formatDateTimeAr,
  formatIQD,
  ORDER_STATUS_META,
  PAYMENT_STATUS_META,
  PRICING_BASIS_LABELS,
  PRINT_COLOR_LABELS,
  PRINT_SIDES_LABELS,
} from "@/lib/format";
import { LogoMark } from "@/components/Logo";
import { PrintReceiptButton } from "@/components/admin/PrintReceiptButton";

export const dynamic = "force-dynamic";

export default async function ReceiptPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireStaff();
  if (!user) redirect("/admin");

  const { id } = await params;
  const order = getOrderById(Number(id), true);
  if (!order) notFound();

  const settings = getSettings();
  const payment = order.payment;

  return (
    <div className="container" style={{ paddingBottom: 40 }}>
      <div
        className="no-print"
        style={{
          maxWidth: 720,
          margin: "20px auto 0",
          display: "flex",
          justifyContent: "space-between",
          gap: 10,
          flexWrap: "wrap",
        }}
      >
        <Link href="/admin" className="btn btn-outline">
          <ArrowRight size={16} />
          العودة للوحة الإدارة
        </Link>
        <PrintReceiptButton />
      </div>

      <article className="receipt-shell">
        <header
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderBottom: "2px solid #0b192c",
            paddingBottom: 18,
            marginBottom: 20,
            gap: 16,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <LogoMark size={52} />
            <div>
              <h1 style={{ fontSize: "1.35rem", fontWeight: 800, color: "#0b192c" }}>
                {settings.office_name}
              </h1>
              <div style={{ fontSize: "0.72rem", color: "#9a7424", letterSpacing: "0.1em", direction: "ltr", textAlign: "right" }}>
                {settings.office_name_en}
              </div>
              <div style={{ fontSize: "0.82rem", color: "#475569" }}>{settings.address}</div>
            </div>
          </div>

          <div style={{ textAlign: "left" }}>
            <div style={{ fontSize: "0.8rem", color: "#64748b" }}>وصل طلب رقم</div>
            <div style={{ fontSize: "1.2rem", fontWeight: 800, direction: "ltr" }}>
              {order.order_number}
            </div>
            <div style={{ fontSize: "0.78rem", color: "#64748b" }}>
              {formatDateTimeAr(order.created_at)}
            </div>
          </div>
        </header>

        <section
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 14,
            marginBottom: 20,
            fontSize: "0.92rem",
          }}
        >
          <div>
            <strong>الزبون:</strong> {order.customer_name}
          </div>
          <div>
            <strong>رقم الهاتف:</strong> <span dir="ltr">{order.customer_phone}</span>
          </div>
          <div>
            <strong>الخدمة:</strong> {order.service_name}
          </div>
          <div>
            <strong>حالة الطلب:</strong> {ORDER_STATUS_META[order.status].label}
          </div>
        </section>

        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            marginBottom: 22,
            fontSize: "0.9rem",
          }}
        >
          <thead>
            <tr style={{ background: "#f1f5f9" }}>
              <th style={{ padding: 10, border: "1px solid #cbd5e1", textAlign: "right" }}>
                البيان
              </th>
              <th style={{ padding: 10, border: "1px solid #cbd5e1", textAlign: "right" }}>
                التفاصيل
              </th>
            </tr>
          </thead>
          <tbody>
            {order.order_type === "sim" ? (
              <>
                <tr>
                  <td style={{ padding: 10, border: "1px solid #cbd5e1" }}>شركة الاتصال</td>
                  <td style={{ padding: 10, border: "1px solid #cbd5e1" }}>{order.sim_company}</td>
                </tr>
                <tr>
                  <td style={{ padding: 10, border: "1px solid #cbd5e1" }}>نوع الشريحة / الخدمة</td>
                  <td style={{ padding: 10, border: "1px solid #cbd5e1" }}>
                    {order.sim_type} — {order.sim_service}
                  </td>
                </tr>
              </>
            ) : (
              <>
                <tr>
                  <td style={{ padding: 10, border: "1px solid #cbd5e1" }}>مواصفات الطباعة</td>
                  <td style={{ padding: 10, border: "1px solid #cbd5e1" }}>
                    {order.print_type} · {PRINT_COLOR_LABELS[order.print_color]} ·{" "}
                    {PRINT_SIDES_LABELS[order.print_sides]}
                  </td>
                </tr>
                <tr>
                  <td style={{ padding: 10, border: "1px solid #cbd5e1" }}>
                    صفحات الملف × عدد النسخ
                  </td>
                  <td style={{ padding: 10, border: "1px solid #cbd5e1" }}>
                    {order.pages_count} صفحة × {order.copies} نسخة
                  </td>
                </tr>
                <tr>
                  <td style={{ padding: 10, border: "1px solid #cbd5e1" }}>
                    الأوراق الفعلية / قاعدة التسعير
                  </td>
                  <td style={{ padding: 10, border: "1px solid #cbd5e1" }}>
                    {order.physical_sheets} ورقة ({PRICING_BASIS_LABELS[order.pricing_basis]})
                  </td>
                </tr>
                <tr>
                  <td style={{ padding: 10, border: "1px solid #cbd5e1" }}>سعر الوحدة × الوحدات</td>
                  <td style={{ padding: 10, border: "1px solid #cbd5e1" }}>
                    {formatIQD(order.unit_price)} × {order.billable_units} ={" "}
                    {formatIQD(order.subtotal)}
                  </td>
                </tr>
              </>
            )}
            {order.extra_fee > 0 && (
              <tr>
                <td style={{ padding: 10, border: "1px solid #cbd5e1" }}>رسوم إضافية</td>
                <td style={{ padding: 10, border: "1px solid #cbd5e1" }}>
                  {formatIQD(order.extra_fee)}
                </td>
              </tr>
            )}
          </tbody>
        </table>

        <section
          style={{
            background: "#f8fafc",
            border: "1px solid #cbd5e1",
            borderRadius: 10,
            padding: 16,
            marginBottom: 20,
            fontSize: "0.95rem",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
            <span>المبلغ الكلي</span>
            <strong>{formatIQD(payment?.total_amount ?? order.total_price)}</strong>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
            <span>العربون</span>
            <strong>{formatIQD(payment?.deposit_amount ?? 0)}</strong>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
            <span>المبلغ المدفوع (نقداً داخل المكتب)</span>
            <strong>{formatIQD(payment?.paid_amount ?? 0)}</strong>
          </div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              paddingTop: 8,
              borderTop: "1px solid #cbd5e1",
              fontSize: "1.08rem",
            }}
          >
            <strong>المبلغ المتبقي</strong>
            <strong>{formatIQD(payment?.remaining_amount ?? order.total_price)}</strong>
          </div>
          {payment && (
            <div style={{ marginTop: 8, fontSize: "0.86rem", color: "#475569" }}>
              حالة الدفع: <strong>{PAYMENT_STATUS_META[payment.payment_status].label}</strong>
            </div>
          )}
        </section>

        <footer
          style={{
            textAlign: "center",
            fontSize: "0.82rem",
            color: "#64748b",
            borderTop: "1px dashed #cbd5e1",
            paddingTop: 14,
          }}
        >
          <div>
            للتواصل: <span dir="ltr">{settings.phone_primary}</span>
            {settings.phone_secondary && (
              <>
                {" · "}
                <span dir="ltr">{settings.phone_secondary}</span>
              </>
            )}
          </div>
          <div>{settings.working_hours}</div>
          <div style={{ marginTop: 4 }}>شكراً لاختياركم {settings.office_name}</div>
        </footer>
      </article>
    </div>
  );
}
