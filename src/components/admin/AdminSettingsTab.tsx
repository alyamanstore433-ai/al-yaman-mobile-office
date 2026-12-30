"use client";

import { useEffect, useState } from "react";
import { Save, Send, UserPlus } from "lucide-react";
import type { OfficeSettings, UserRecord } from "@/lib/types";

export function AdminSettingsTab({
  settings,
  telegramConfigured,
  isAdmin,
  onRefresh,
  notify,
}: {
  settings: OfficeSettings;
  telegramConfigured: boolean;
  isAdmin: boolean;
  onRefresh: () => Promise<void>;
  notify: (msg: string, type?: "success" | "error") => void;
}) {
  const [form, setForm] = useState<OfficeSettings>(settings);
  const [heroFile, setHeroFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [testingTg, setTestingTg] = useState(false);
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [newUser, setNewUser] = useState({
    name: "",
    email: "",
    password: "",
    role: "staff" as "admin" | "staff",
  });

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  useEffect(() => {
    if (!isAdmin) return;
    fetch("/api/admin/users")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.users) setUsers(d.users);
      })
      .catch(() => {});
  }, [isAdmin]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      for (const [k, v] of Object.entries(form)) {
        fd.append(k, String(v ?? ""));
      }
      if (heroFile) fd.append("hero_image", heroFile);

      const res = await fetch("/api/admin/settings", { method: "PATCH", body: fd });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "تعذر حفظ الإعدادات.", "error");
        return;
      }
      setHeroFile(null);
      notify("تم حفظ إعدادات المكتب بنجاح.");
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const handleTestTelegram = async () => {
    setTestingTg(true);
    try {
      const res = await fetch("/api/admin/telegram/test", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "تعذر إرسال رسالة الاختبار.", "error");
        return;
      }
      notify("تم إرسال رسالة اختبار Telegram بنجاح إلى حساب/مجموعة المكتب.");
    } finally {
      setTestingTg(false);
    }
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newUser),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || "تعذر إضافة المستخدم.", "error");
      return;
    }
    notify("تم إضافة حساب الموظف بنجاح.");
    setNewUser({ name: "", email: "", password: "", role: "staff" });
    setUsers((prev) => [...prev, data.user]);
  };

  const toggleUserActive = async (u: UserRecord) => {
    const res = await fetch(`/api/admin/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: u.is_active !== 1 }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || "تعذر تحديث حالة الحساب.", "error");
      return;
    }
    setUsers((prev) => prev.map((x) => (x.id === u.id ? data.user : x)));
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <form onSubmit={handleSaveSettings} className="card">
        <h2 className="card-title">معلومات المكتب وساعات العمل وصورة الواجهة</h2>
        <div className="form-grid">
          <div className="form-group">
            <label className="form-label">اسم المكتب</label>
            <input
              className="input"
              value={form.office_name}
              onChange={(e) => setForm({ ...form, office_name: e.target.value })}
              disabled={!isAdmin}
            />
          </div>
          <div className="form-group">
            <label className="form-label">الاسم بالإنكليزية</label>
            <input
              className="input"
              dir="ltr"
              value={form.office_name_en}
              onChange={(e) => setForm({ ...form, office_name_en: e.target.value })}
              disabled={!isAdmin}
            />
          </div>
          <div className="form-group full">
            <label className="form-label">العنوان</label>
            <input
              className="input"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              disabled={!isAdmin}
            />
          </div>
          <div className="form-group">
            <label className="form-label">رقم الهاتف الأول</label>
            <input
              className="input"
              dir="ltr"
              value={form.phone_primary}
              onChange={(e) => setForm({ ...form, phone_primary: e.target.value })}
              disabled={!isAdmin}
            />
          </div>
          <div className="form-group">
            <label className="form-label">رقم الهاتف الثاني</label>
            <input
              className="input"
              dir="ltr"
              value={form.phone_secondary}
              onChange={(e) => setForm({ ...form, phone_secondary: e.target.value })}
              disabled={!isAdmin}
            />
          </div>
          <div className="form-group">
            <label className="form-label">رقم واتساب</label>
            <input
              className="input"
              dir="ltr"
              value={form.whatsapp_number}
              onChange={(e) => setForm({ ...form, whatsapp_number: e.target.value })}
              disabled={!isAdmin}
            />
          </div>
          <div className="form-group">
            <label className="form-label">ساعات العمل (تظهر للزوار)</label>
            <input
              className="input"
              value={form.working_hours}
              onChange={(e) => setForm({ ...form, working_hours: e.target.value })}
              disabled={!isAdmin}
            />
          </div>
          <div className="form-group full">
            <label className="form-label">رابط الموقع على خرائط Google</label>
            <input
              className="input"
              dir="ltr"
              value={form.maps_url}
              onChange={(e) => setForm({ ...form, maps_url: e.target.value })}
              disabled={!isAdmin}
            />
          </div>
          <div className="form-group full">
            <label className="form-label">نبذة تعريفية عن المكتب</label>
            <textarea
              className="textarea"
              value={form.about_text}
              onChange={(e) => setForm({ ...form, about_text: e.target.value })}
              disabled={!isAdmin}
            />
          </div>
          <div className="form-group full">
            <label className="form-label">تحديث صورة المكتب الرئيسية (JPG أو PNG)</label>
            <input
              type="file"
              accept=".jpg,.jpeg,.png,image/jpeg,image/png"
              className="input"
              onChange={(e) => setHeroFile(e.target.files?.[0] || null)}
              disabled={!isAdmin}
            />
          </div>
          <div className="form-group full">
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700 }}>
              <input
                type="checkbox"
                checked={form.telegram_notify_status === "1"}
                onChange={(e) =>
                  setForm({ ...form, telegram_notify_status: e.target.checked ? "1" : "0" })
                }
                disabled={!isAdmin}
              />
              إرسال إشعار Telegram تلقائياً عند تغيير حالة الطلب
            </label>
          </div>
        </div>

        {isAdmin && (
          <button type="submit" className="btn btn-primary" style={{ marginTop: 16 }} disabled={saving}>
            <Save size={16} />
            {saving ? "جارٍ الحفظ..." : "حفظ الإعدادات"}
          </button>
        )}
      </form>

      {/* Telegram Status */}
      <div className="card">
        <h2 className="card-title">حالة ربط بوت Telegram (محمي في الخادم)</h2>
        <div className={`alert ${telegramConfigured ? "alert-success" : "alert-warn"}`}>
          <span>
            {telegramConfigured
              ? "مفاتيح Telegram Bot مضبوطة في متغيرات البيئة على الخادم بشكل آمن (لا تظهر للمتصفح أبداً)."
              : "لم تُضبط متغيرات TELEGRAM_BOT_TOKEN و TELEGRAM_CHAT_ID بعد في ملف .env.local أو إعدادات الاستضافة."}
          </span>
        </div>
        {isAdmin && (
          <button
            type="button"
            className="btn btn-outline"
            onClick={handleTestTelegram}
            disabled={testingTg}
          >
            <Send size={16} />
            {testingTg ? "جارٍ الاختبار..." : "إرسال رسالة اختبار إلى Telegram"}
          </button>
        )}
      </div>

      {/* Staff/Admin Management */}
      {isAdmin && (
        <div className="card">
          <h2 className="card-title">إدارة المدير والموظفين (الصلاحيات)</h2>
          <div className="table-wrap" style={{ marginBottom: 18 }}>
            <table className="data-table" style={{ minWidth: 500 }}>
              <thead>
                <tr>
                  <th>الاسم</th>
                  <th>البريد الإلكتروني</th>
                  <th>الصلاحية</th>
                  <th>الحالة</th>
                  <th>إجراء</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td><strong>{u.name}</strong></td>
                    <td dir="ltr" style={{ textAlign: "right" }}>{u.email}</td>
                    <td>{u.role === "admin" ? "مدير كامل" : "موظف"}</td>
                    <td>
                      <span className={`badge ${u.is_active === 1 ? "badge-ready" : "badge-cancelled"}`}>
                        {u.is_active === 1 ? "مفعّل" : "معطّل"}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => toggleUserActive(u)}
                      >
                        {u.is_active === 1 ? "تعطيل" : "تفعيل"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <form onSubmit={handleAddUser} className="form-grid">
            <div className="form-group">
              <label className="form-label">اسم الموظف</label>
              <input
                className="input"
                value={newUser.name}
                onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">البريد الإلكتروني</label>
              <input
                type="email"
                className="input"
                dir="ltr"
                value={newUser.email}
                onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">كلمة المرور (8 أحرف فأكثر)</label>
              <input
                type="password"
                className="input"
                minLength={8}
                value={newUser.password}
                onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">الصلاحية</label>
              <select
                className="select"
                value={newUser.role}
                onChange={(e) =>
                  setNewUser({ ...newUser, role: e.target.value as "admin" | "staff" })
                }
              >
                <option value="staff">موظف (إدارة الطلبات والمدفوعات فقط)</option>
                <option value="admin">مدير (صلاحيات كاملة)</option>
              </select>
            </div>
            <div className="form-group full">
              <button type="submit" className="btn btn-gold">
                <UserPlus size={16} />
                إضافة حساب جديد
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
