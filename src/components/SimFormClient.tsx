"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Info,
  Loader2,
  Search,
  Send,
  SmartphoneNfc,
} from "lucide-react";
import type { ServiceWithPrice } from "@/lib/types";

const TELECOM_COMPANIES = ["زين العراق (Zain)", "آسياسيل (Asiacell)", "كورك (Korek)", "شركة أخرى"];
const SIM_TYPES = ["شريحة جديدة", "بدل فاقد", "شريحة إلكترونية (eSIM)", "تحديث بيانات شريحة"];
const SIM_SERVICES = [
  "حجز واستخراج شريحة جديدة",
  "استبدال شريحة تالفة أو مفقودة",
  "تحويل إلى eSIM",
  "استفسار عن باقة أو رقم مميز",
];

export function SimFormClient({ simService }: { simService: ServiceWithPrice | null }) {
  const [simCompany, setSimCompany] = useState(TELECOM_COMPANIES[0]);
  const [simType, setSimType] = useState(SIM_TYPES[0]);
  const [simServiceType, setSimServiceType] = useState(SIM_SERVICES[0]);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerNotes, setCustomerNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [orderNumber, setOrderNumber] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!simService) {
      setError("خدمة شرائح الاتصال غير مفعلة حالياً.");
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("service_id", String(simService.id));
      fd.append("customer_name", customerName.trim());
      fd.append("customer_phone", customerPhone.trim());
      fd.append("sim_company", simCompany);
      fd.append("sim_type", simType);
      fd.append("sim_service", simServiceType);
      fd.append("customer_notes", customerNotes.trim());

      const res = await fetch("/api/orders", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "تعذر إرسال طلب الشريحة.");
        return;
      }
      setOrderNumber(data.order.order_number);
    } catch {
      setError("حدث خطأ في الاتصال بالخادم.");
    } finally {
      setSubmitting(false);
    }
  };

  if (orderNumber) {
    return (
      <div className="card" style={{ maxWidth: 620, margin: "0 auto", textAlign: "center" }}>
        <div
          style={{
            width: 62,
            height: 62,
            borderRadius: "50%",
            background: "var(--success-bg)",
            color: "var(--success-fg)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            margin: "0 auto 14px",
          }}
        >
          <CheckCircle2 size={32} />
        </div>
        <h2 style={{ fontSize: "1.45rem", fontWeight: 800, marginBottom: 8 }}>
          تم تسجيل طلب الشريحة بنجاح
        </h2>
        <p style={{ color: "var(--text-secondary)", marginBottom: 18 }}>
          يرجى مراجعة المكتب لإتمام إجراءات التوثيق والتفعيل الرسمي داخل المكتب فقط.
        </p>
        <div
          style={{
            background: "var(--navy-900)",
            color: "#fff",
            borderRadius: 12,
            padding: 18,
            marginBottom: 20,
          }}
        >
          <div style={{ fontSize: "0.82rem", color: "#bfd0e6" }}>رقم الطلب</div>
          <div style={{ fontSize: "1.65rem", fontWeight: 800, color: "#dfba62", direction: "ltr" }}>
            {orderNumber}
          </div>
        </div>
        <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
          <Link
            href={`/track?order=${encodeURIComponent(orderNumber)}&phone=${encodeURIComponent(customerPhone)}`}
            className="btn btn-primary"
          >
            <Search size={17} />
            متابعة الطلب
          </Link>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => {
              setOrderNumber("");
              setCustomerNotes("");
            }}
          >
            تقديم طلب جديد
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 740, margin: "0 auto" }}>
      <div className="alert alert-warn" role="note">
        <Info size={20} style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          <strong>تنويه رسمي مهم:</strong> يتم استقبال طلبات الحجز والاستفسار فقط عبر الموقع، بينما{" "}
          <strong>تتم إجراءات التحقق وتفعيل شرائح الاتصال رسمياً داخل المكتب حصراً</strong> بحضور صاحب الطلب ومستمسكاته الرسمية. لا يتم أي تفعيل إلكتروني عبر الموقع.
        </div>
      </div>

      <form onSubmit={handleSubmit} className="card">
        <h2 className="card-title">
          <SmartphoneNfc size={22} style={{ color: "var(--gold-500)" }} />
          نموذج طلب شريحة اتصال
        </h2>

        {error && (
          <div className="alert alert-error" role="alert">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        <div className="form-grid">
          <div className="form-group">
            <label htmlFor="sim_company" className="form-label">
              شركة الاتصال *
            </label>
            <select
              id="sim_company"
              className="select"
              value={simCompany}
              onChange={(e) => setSimCompany(e.target.value)}
            >
              {TELECOM_COMPANIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="sim_type" className="form-label">
              نوع الشريحة *
            </label>
            <select
              id="sim_type"
              className="select"
              value={simType}
              onChange={(e) => setSimType(e.target.value)}
            >
              {SIM_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group full">
            <label htmlFor="sim_service" className="form-label">
              نوع الخدمة المطلوبة *
            </label>
            <select
              id="sim_service"
              className="select"
              value={simServiceType}
              onChange={(e) => setSimServiceType(e.target.value)}
            >
              {SIM_SERVICES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="sim_name" className="form-label">
              اسم الزبون *
            </label>
            <input
              id="sim_name"
              type="text"
              className="input"
              placeholder="الاسم الكامل"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="sim_phone" className="form-label">
              رقم الهاتف للتواصل *
            </label>
            <input
              id="sim_phone"
              type="tel"
              className="input"
              placeholder="0770XXXXXXX"
              dir="ltr"
              style={{ textAlign: "right" }}
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              required
            />
          </div>

          <div className="form-group full">
            <label htmlFor="sim_notes" className="form-label">
              ملاحظات إضافية
            </label>
            <textarea
              id="sim_notes"
              className="textarea"
              placeholder="أي تفاصيل أو أوقات مناسبة لزيارة المكتب..."
              value={customerNotes}
              onChange={(e) => setCustomerNotes(e.target.value)}
            />
          </div>
        </div>

        <button
          type="submit"
          className="btn btn-gold btn-lg"
          style={{ width: "100%", marginTop: 20 }}
          disabled={submitting}
        >
          {submitting ? (
            <>
              <Loader2 size={18} />
              جارٍ إرسال الطلب...
            </>
          ) : (
            <>
              <Send size={18} />
              إرسال طلب الشريحة
            </>
          )}
        </button>
      </form>
    </div>
  );
}
