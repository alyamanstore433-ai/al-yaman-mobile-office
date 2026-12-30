"use client";

import { useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import { formatDateAr } from "@/lib/format";
import type { OfferRecord } from "@/lib/types";

export function AdminOffersTab({
  offers,
  isAdmin,
  onRefresh,
  notify,
}: {
  offers: OfferRecord[];
  isAdmin: boolean;
  onRefresh: () => Promise<void>;
  notify: (msg: string, type?: "success" | "error") => void;
}) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [titleAr, setTitleAr] = useState("");
  const [descriptionAr, setDescriptionAr] = useState("");
  const [discountBadge, setDiscountBadge] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [imageFile, setImageFile] = useState<File | null>(null);

  const openNew = () => {
    setEditingId(null);
    setTitleAr("");
    setDescriptionAr("");
    setDiscountBadge("");
    setExpiresAt("");
    setIsActive(true);
    setImageFile(null);
    setShowForm(true);
  };

  const openEdit = (offer: OfferRecord) => {
    setEditingId(offer.id);
    setTitleAr(offer.title_ar);
    setDescriptionAr(offer.description_ar);
    setDiscountBadge(offer.discount_badge);
    setExpiresAt(offer.expires_at || "");
    setIsActive(offer.is_active === 1);
    setImageFile(null);
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const fd = new FormData();
    fd.append("title_ar", titleAr.trim());
    fd.append("description_ar", descriptionAr.trim());
    fd.append("discount_badge", discountBadge.trim());
    fd.append("expires_at", expiresAt.trim());
    fd.append("is_active", isActive ? "true" : "false");
    if (imageFile) fd.append("image", imageFile);

    const url = editingId ? `/api/admin/offers/${editingId}` : "/api/admin/offers";
    const method = editingId ? "PATCH" : "POST";

    const res = await fetch(url, { method, body: fd });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || "تعذر حفظ العرض.", "error");
      return;
    }
    notify(editingId ? "تم تعديل العرض بنجاح." : "تمت إضافة العرض بنجاح.");
    setShowForm(false);
    setEditingId(null);
    await onRefresh();
  };

  const handleDelete = async (offer: OfferRecord) => {
    if (!window.confirm(`هل تريد حذف العرض "${offer.title_ar}"؟`)) return;
    const res = await fetch(`/api/admin/offers/${offer.id}`, { method: "DELETE" });
    if (!res.ok) {
      notify("تعذر حذف العرض.", "error");
      return;
    }
    notify("تم حذف العرض.");
    await onRefresh();
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div className="toolbar">
        <h2 style={{ fontSize: "1.15rem", fontWeight: 800 }}>إدارة العروض والخصومات</h2>
        {isAdmin && (
          <button type="button" className="btn btn-gold btn-sm" onClick={openNew}>
            <Plus size={16} />
            إضافة عرض جديد
          </button>
        )}
      </div>

      {showForm && isAdmin && (
        <form onSubmit={handleSave} className="card">
          <h3 className="card-title">{editingId ? "تعديل العرض" : "إضافة عرض جديد"}</h3>
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">عنوان العرض *</label>
              <input
                className="input"
                value={titleAr}
                onChange={(e) => setTitleAr(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">شارة الخصم (مثال: خصم 20%)</label>
              <input
                className="input"
                value={discountBadge}
                onChange={(e) => setDiscountBadge(e.target.value)}
              />
            </div>

            <div className="form-group full">
              <label className="form-label">وصف العرض</label>
              <textarea
                className="textarea"
                value={descriptionAr}
                onChange={(e) => setDescriptionAr(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">تاريخ انتهاء العرض</label>
              <input
                type="date"
                className="input"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">صورة العرض (JPG أو PNG)</label>
              <input
                type="file"
                accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                className="input"
                onChange={(e) => setImageFile(e.target.files?.[0] || null)}
              />
            </div>

            <div className="form-group">
              <label style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700 }}>
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                عرض مفعّل وظاهر في الصفحة الرئيسية
              </label>
            </div>
          </div>

          <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
            <button type="submit" className="btn btn-primary">
              <Save size={16} />
              حفظ العرض
            </button>
            <button type="button" className="btn btn-outline" onClick={() => setShowForm(false)}>
              إلغاء
            </button>
          </div>
        </form>
      )}

      <div className="offers-grid">
        {offers.map((offer) => (
          <div key={offer.id} className="offer-card" style={{ background: "var(--bg-surface)" }}>
            <div className="offer-img-wrap">
              <img src={offer.image_url || "/images/offer-printing.jpg"} alt={offer.title_ar} />
              {offer.discount_badge && <span className="offer-badge">{offer.discount_badge}</span>}
            </div>
            <div className="offer-body">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <h3 className="offer-title">{offer.title_ar}</h3>
                <span className={`badge ${offer.is_active === 1 ? "badge-ready" : "badge-cancelled"}`}>
                  {offer.is_active === 1 ? "نشط" : "متوقف"}
                </span>
              </div>
              <p className="offer-desc">{offer.description_ar}</p>
              <div className="offer-expiry">
                الانتهاء: {formatDateAr(offer.expires_at)}
              </div>
              {isAdmin && (
                <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => openEdit(offer)}>
                    تعديل
                  </button>
                  <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDelete(offer)}>
                    <Trash2 size={14} />
                    حذف
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
