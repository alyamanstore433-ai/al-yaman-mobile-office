"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Clock, FileText, Loader2, Search, ShieldCheck } from "lucide-react";
import {
  formatDateTimeAr,
  formatFileSize,
  formatIQD,
  ORDER_STATUS_META,
  PAYMENT_STATUS_META,
  PRICING_BASIS_LABELS,
  PRINT_COLOR_LABELS,
  PRINT_SIDES_LABELS,
} from "@/lib/format";
import type { OrderStatus, PaymentStatus, PricingBasis, PrintColor, PrintSides } from "@/lib/types";

interface TrackedOrder {
  order_number: string;
  customer_name: string;
  service_name: string;
  order_type: "print" | "sim" | "mobile";
  print_type: string;
  print_color: PrintColor;
  print_sides: PrintSides;
  copies: number;
  pages_count: number;
  physical_sheets: number;
  billable_units: number;
  pricing_basis: PricingBasis;
  unit_price: number;
  subtotal: number;
  extra_fee: number;
  total_price: number;
  sim_company: string;
  sim_type: string;
  sim_service: string;
  status: OrderStatus;
  created_at: string;
  updated_at: string;
  files_count: number;
  files: { original_name: string; file_size: number; page_count: number }[];
  payment: {
    total_amount: number;
    deposit_amount: number;
    paid_amount: number;
    remaining_amount: number;
    payment_status: PaymentStatus;
  } | null;
  history: { status: OrderStatus; note: string; created_at: string }[];
}

export function TrackClient({
  initialOrder,
  initialPhone,
}: {
  initialOrder?: string;
  initialPhone?: string;
}) {
  const [orderNumber, setOrderNumber] = useState(initialOrder || "");
  const [phone, setPhone] = useState(initialPhone || "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [order, setOrder] = useState<TrackedOrder | null>(null);

  const performLookup = async (ord: string, ph: string) => {
    setError("");
    setOrder(null);
    setLoading(true);
    try {
      const res = await fetch("/api/orders/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order_number: ord.trim(), phone: ph.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "لم يتم العثور على الطلب.");
        return;
      }
      setOrder(data.order);
    } catch {
      setError("حدث خطأ في الاتصال بالخادم.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialOrder && initialPhone) {
      performLookup(initialOrder, initialPhone);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    performLookup(orderNumber, phone);
  };

  return (
    <div style={{ maxWidth: 780, margin: "0 auto", display: "flex", flexDirection: "column", gap: 24 }}>
      <form onSubmit={handleSubmit} className="card">
        <div className="alert alert-info" style={{ marginBottom: 18 }}>
          <ShieldCheck size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            لحماية خصوصيتك، يجب إدخال رقم الطلب مع رقم الهاتف المسجل به معاً ولا يمكن مشاهدة طلبات الآخرين.
          </span>
        </div>

        <div className="form-grid">
          <div className="form-group">
            <label htmlFor="track_order_number" className="form-label">
              رقم الطلب *
            </label>
            <input
              id="track_order_number"
              type="text"
              className="input"
              placeholder="مثال: YM-261230-1234"
              dir="ltr"
              style={{ textAlign: "right" }}
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="track_phone" className="form-label">
              رقم الهاتف *
            </label>
            <input
              id="track_phone"
              type="tel"
              className="input"
              placeholder="0770XXXXXXX"
              dir="ltr"
              style={{ textAlign: "right" }}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
            />
          </div>
        </div>

        <button
          type="submit"
          className="btn btn-primary btn-lg"
          style={{ width: "100%", marginTop: 18 }}
          disabled={loading}
          id="track-submit-btn"
        >
          {loading ? (
            <>
              <Loader2 size={18} />
              جارٍ البحث...
            </>
          ) : (
            <>
              <Search size={18} />
              عرض حالة الطلب
            </>
          )}
        </button>
      </form>

      {error && (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {order && (
        <div className="card" id="tracked-order-card">
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
              paddingBottom: 16,
              marginBottom: 16,
              borderBottom: "1px solid var(--border)",
            }}
          >
            <div>
              <div style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>رقم الطلب</div>
              <div style={{ fontSize: "1.4rem", fontWeight: 800, direction: "ltr", textAlign: "right" }}>
                {order.order_number}
              </div>
            </div>
            <span className={`badge ${ORDER_STATUS_META[order.status].badgeClass}`} style={{ fontSize: "0.92rem", padding: "7px 14px" }}>
              {ORDER_STATUS_META[order.status].label}
            </span>
          </div>

          <div className="form-grid" style={{ marginBottom: 20 }}>
            <div>
              <div className="summary-row">
                <span>الزبون</span>
                <strong>{order.customer_name}</strong>
              </div>
              <div className="summary-row">
                <span>الخدمة</span>
                <strong>{order.service_name}</strong>
              </div>
              {order.order_type === "sim" ? (
                <>
                  <div className="summary-row">
                    <span>شركة الاتصال</span>
                    <strong>{order.sim_company}</strong>
                  </div>
                  <div className="summary-row">
                    <span>نوع الشريحة</span>
                    <strong>{order.sim_type}</strong>
                  </div>
                  <div className="summary-row">
                    <span>نوع الخدمة</span>
                    <strong>{order.sim_service}</strong>
                  </div>
                </>
              ) : (
                <>
                  <div className="summary-row">
                    <span>الطباعة</span>
                    <strong>
                      {PRINT_COLOR_LABELS[order.print_color]} · {PRINT_SIDES_LABELS[order.print_sides]}
                    </strong>
                  </div>
                  <div className="summary-row">
                    <span>صفحات الملف / النسخ</span>
                    <strong>
                      {order.pages_count} صفحة × {order.copies} نسخة
                    </strong>
                  </div>
                  <div className="summary-row">
                    <span>الأوراق الفعلية</span>
                    <strong>
                      {order.physical_sheets} ورقة ({PRICING_BASIS_LABELS[order.pricing_basis]})
                    </strong>
                  </div>
                </>
              )}
            </div>

            <div>
              <div className="summary-row">
                <span>السعر الإجمالي</span>
                <strong>
                  {order.total_price > 0 ? formatIQD(order.total_price) : "يُحدد داخل المكتب"}
                </strong>
              </div>
              {order.payment && (
                <>
                  <div className="summary-row">
                    <span>المبلغ المدفوع</span>
                    <strong>{formatIQD(order.payment.paid_amount)}</strong>
                  </div>
                  <div className="summary-row">
                    <span>المبلغ المتبقي</span>
                    <strong>{formatIQD(order.payment.remaining_amount)}</strong>
                  </div>
                  <div className="summary-row">
                    <span>حالة الدفع</span>
                    <span className={`badge ${PAYMENT_STATUS_META[order.payment.payment_status].badgeClass}`}>
                      {PAYMENT_STATUS_META[order.payment.payment_status].label}
                    </span>
                  </div>
                </>
              )}
              <div className="summary-row">
                <span>تاريخ الإرسال</span>
                <strong style={{ fontSize: "0.84rem" }}>{formatDateTimeAr(order.created_at)}</strong>
              </div>
            </div>
          </div>

          {order.files.length > 0 && (
            <div style={{ marginBottom: 22 }}>
              <h3 style={{ fontSize: "1rem", fontWeight: 800, marginBottom: 10 }}>
                الملفات المرفقة ({order.files.length})
              </h3>
              <div className="file-list" style={{ marginTop: 0 }}>
                {order.files.map((f, idx) => (
                  <div key={idx} className="file-item">
                    <div className="file-info">
                      <FileText size={18} style={{ color: "var(--gold-500)" }} />
                      <div>
                        <div className="file-name">{f.original_name}</div>
                        <div className="file-meta">
                          {formatFileSize(f.file_size)} · {f.page_count} صفحة
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <h3 style={{ fontSize: "1rem", fontWeight: 800, marginBottom: 14, display: "flex", alignItems: "center", gap: 6 }}>
              <Clock size={18} style={{ color: "var(--gold-500)" }} />
              سجل تحديثات الطلب
            </h3>
            <div className="timeline">
              {order.history.map((item, idx) => (
                <div key={idx} className="timeline-item">
                  <span className="timeline-dot" />
                  <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                    <span className={`badge ${ORDER_STATUS_META[item.status].badgeClass}`}>
                      {ORDER_STATUS_META[item.status].label}
                    </span>
                    <span className="timeline-time">{formatDateTimeAr(item.created_at)}</span>
                  </div>
                  {item.note && (
                    <p style={{ fontSize: "0.88rem", color: "var(--text-secondary)", marginTop: 4 }}>
                      {item.note}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
