"use client";

import { useState } from "react";
import { Eye, EyeOff, Plus, Save, Trash2 } from "lucide-react";
import { formatIQD, PRICING_BASIS_LABELS } from "@/lib/format";
import type { PricingBasis, ServiceWithPrice } from "@/lib/types";

export function AdminServicesTab({
  services,
  isAdmin,
  onRefresh,
  notify,
}: {
  services: ServiceWithPrice[];
  isAdmin: boolean;
  onRefresh: () => Promise<void>;
  notify: (msg: string, type?: "success" | "error") => void;
}) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showNew, setShowNew] = useState(false);

  const [form, setForm] = useState({
    name_ar: "",
    description_ar: "",
    icon_key: "printer",
    category: "print" as "print" | "sim" | "mobile",
    requires_files: true,
    is_active: true,
    sort_order: 10,
    unit_price_bw: 0,
    unit_price_color: 0,
    double_sided_multiplier: 1,
    pricing_basis: "per_sheet" as PricingBasis,
    extra_fee_default: 0,
    notes_ar: "",
  });

  const startEdit = (s: ServiceWithPrice) => {
    setShowNew(false);
    setEditingId(s.id);
    setForm({
      name_ar: s.name_ar,
      description_ar: s.description_ar,
      icon_key: s.icon_key,
      category: s.category,
      requires_files: s.requires_files === 1,
      is_active: s.is_active === 1,
      sort_order: s.sort_order,
      unit_price_bw: s.price?.unit_price_bw ?? 0,
      unit_price_color: s.price?.unit_price_color ?? 0,
      double_sided_multiplier: s.price?.double_sided_multiplier ?? 1,
      pricing_basis: s.price?.pricing_basis ?? "per_sheet",
      extra_fee_default: s.price?.extra_fee_default ?? 0,
      notes_ar: s.price?.notes_ar ?? "",
    });
  };

  const startNew = () => {
    setEditingId(null);
    setShowNew(true);
    setForm({
      name_ar: "",
      description_ar: "",
      icon_key: "layers",
      category: "print",
      requires_files: true,
      is_active: true,
      sort_order: services.length + 1,
      unit_price_bw: 100,
      unit_price_color: 250,
      double_sided_multiplier: 1,
      pricing_basis: "per_sheet",
      extra_fee_default: 0,
      notes_ar: "",
    });
  };

  const saveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = editingId ? `/api/admin/services/${editingId}` : "/api/admin/services";
    const method = editingId ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || "تعذر حفظ الخدمة والأسعار.", "error");
      return;
    }
    notify(editingId ? "تم تحديث الخدمة والسعر بنجاح." : "تمت إضافة الخدمة الجديدة بنجاح.");
    setEditingId(null);
    setShowNew(false);
    await onRefresh();
  };

  const toggleActive = async (s: ServiceWithPrice) => {
    const res = await fetch(`/api/admin/services/${s.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: s.is_active !== 1 }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || "تعذر تحديث الحالة.", "error");
      return;
    }
    notify(s.is_active === 1 ? "تم إخفاء الخدمة من الموقع." : "تم إظهار الخدمة في الموقع.");
    await onRefresh();
  };

  const removeService = async (s: ServiceWithPrice) => {
    if (!window.confirm(`هل أنت متأكد من حذف خدمة "${s.name_ar}"؟`)) return;
    const res = await fetch(`/api/admin/services/${s.id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || "تعذر حذف الخدمة.", "error");
      return;
    }
    notify("تم حذف الخدمة بنجاح.");
    await onRefresh();
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div className="toolbar">
        <div>
          <h2 style={{ fontSize: "1.15rem", fontWeight: 800 }}>إدارة الخدمات وقواعد التسعير</h2>
          <p className="form-hint">
            تحكم في أسعار سحب الملازم (الافتراضي 50 ديناراً) والاستنساخ (250 ديناراً) وأي خدمات أخرى مع تحديد قاعدة الحساب (ورقة فعلية / صفحة مطبوعة).
          </p>
        </div>
        {isAdmin && (
          <button type="button" className="btn btn-gold btn-sm" onClick={startNew}>
            <Plus size={16} />
            إضافة خدمة جديدة
          </button>
        )}
      </div>

      {(showNew || editingId !== null) && isAdmin && (
        <form onSubmit={saveForm} className="card">
          <h3 className="card-title">{editingId ? "تعديل الخدمة والسعر" : "إضافة خدمة جديدة"}</h3>
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">اسم الخدمة *</label>
              <input
                className="input"
                value={form.name_ar}
                onChange={(e) => setForm({ ...form, name_ar: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">التصنيف</label>
              <select
                className="select"
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value as "print" | "sim" | "mobile" })
                }
              >
                <option value="print">طباعة / استنساخ / ملازم</option>
                <option value="sim">شرائح اتصال</option>
                <option value="mobile">خدمات موبايل أخرى</option>
              </select>
            </div>

            <div className="form-group full">
              <label className="form-label">وصف الخدمة</label>
              <input
                className="input"
                value={form.description_ar}
                onChange={(e) => setForm({ ...form, description_ar: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">السعر أبيض وأسود (دينار)</label>
              <input
                type="number"
                min={0}
                className="input"
                value={form.unit_price_bw}
                onChange={(e) =>
                  setForm({ ...form, unit_price_bw: Math.max(0, Number(e.target.value) || 0) })
                }
              />
            </div>

            <div className="form-group">
              <label className="form-label">السعر ملون (دينار)</label>
              <input
                type="number"
                min={0}
                className="input"
                value={form.unit_price_color}
                onChange={(e) =>
                  setForm({ ...form, unit_price_color: Math.max(0, Number(e.target.value) || 0) })
                }
              />
            </div>

            <div className="form-group">
              <label className="form-label">قاعدة التسعير (مهم عند الطباعة وجهين)</label>
              <select
                className="select"
                value={form.pricing_basis}
                onChange={(e) =>
                  setForm({ ...form, pricing_basis: e.target.value as PricingBasis })
                }
              >
                <option value="per_sheet">حسب الورقة الفعلية (الوجهين = نصف الأوراق)</option>
                <option value="per_page">حسب الصفحة المطبوعة (كل وجه يُحسب كوحدة)</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">رسوم إضافية افتراضية (دينار)</label>
              <input
                type="number"
                min={0}
                className="input"
                value={form.extra_fee_default}
                onChange={(e) =>
                  setForm({ ...form, extra_fee_default: Math.max(0, Number(e.target.value) || 0) })
                }
              />
            </div>

            <div className="form-group">
              <label className="form-label">الأيقونة</label>
              <select
                className="select"
                value={form.icon_key}
                onChange={(e) => setForm({ ...form, icon_key: e.target.value })}
              >
                <option value="copy">استنساخ</option>
                <option value="printer">طابعة</option>
                <option value="book-open">ملازم</option>
                <option value="image">صور</option>
                <option value="file-text">مستندات</option>
                <option value="smartphone-nfc">شريحة اتصال</option>
                <option value="wrench">صيانة / خدمات</option>
                <option value="layers">عام</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">الترتيب</label>
              <input
                type="number"
                min={0}
                className="input"
                value={form.sort_order}
                onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) || 0 })}
              />
            </div>

            <div className="form-group full">
              <label className="form-label">ملاحظة التسعير المعروضة للزبون</label>
              <input
                className="input"
                value={form.notes_ar}
                onChange={(e) => setForm({ ...form, notes_ar: e.target.value })}
              />
            </div>
          </div>

          <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
            <button type="submit" className="btn btn-primary">
              <Save size={16} />
              حفظ في قاعدة البيانات
            </button>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                setEditingId(null);
                setShowNew(false);
              }}
            >
              إلغاء
            </button>
          </div>
        </form>
      )}

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>الخدمة</th>
              <th>أبيض وأسود</th>
              <th>ملون</th>
              <th>قاعدة الحساب</th>
              <th>رسوم إضافية</th>
              <th>الحالة</th>
              <th>إجراءات</th>
            </tr>
          </thead>
          <tbody>
            {services.map((s) => (
              <tr key={s.id}>
                <td>
                  <strong>{s.name_ar}</strong>
                  <div className="form-hint">{s.description_ar}</div>
                </td>
                <td>{s.price?.unit_price_bw ? formatIQD(s.price.unit_price_bw) : "بالمكتب"}</td>
                <td>{s.price?.unit_price_color ? formatIQD(s.price.unit_price_color) : "بالمكتب"}</td>
                <td>{s.price ? PRICING_BASIS_LABELS[s.price.pricing_basis] : "-"}</td>
                <td>{s.price?.extra_fee_default ? formatIQD(s.price.extra_fee_default) : "0"}</td>
                <td>
                  <span className={`badge ${s.is_active === 1 ? "badge-ready" : "badge-cancelled"}`}>
                    {s.is_active === 1 ? "ظاهرة" : "مخفية"}
                  </span>
                </td>
                <td>
                  {isAdmin ? (
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => startEdit(s)}>
                        تعديل السعر
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => toggleActive(s)}
                        title={s.is_active === 1 ? "إخفاء" : "إظهار"}
                      >
                        {s.is_active === 1 ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => removeService(s)}
                        title="حذف"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ) : (
                    <span className="form-hint">للمدير فقط</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
