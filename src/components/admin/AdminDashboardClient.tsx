"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  ClipboardList,
  Download,
  Eye,
  FileText,
  Loader2,
  LogOut,
  Printer,
  RefreshCw,
  Search,
  Settings,
  Shield,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import {
  formatDateTimeAr,
  formatFileSize,
  formatIQD,
  ORDER_STATUS_LIST,
  ORDER_STATUS_META,
  PAYMENT_STATUS_META,
  PRICING_BASIS_LABELS,
  PRINT_COLOR_LABELS,
  PRINT_SIDES_LABELS,
} from "@/lib/format";
import type {
  AdminStats,
  OfficeSettings,
  OfferRecord,
  OrderRecord,
  OrderStatus,
  PrintColor,
  PrintSides,
  ServiceWithPrice,
  UserRecord,
} from "@/lib/types";
import { AdminServicesTab } from "./AdminServicesTab";
import { AdminOffersTab } from "./AdminOffersTab";
import { AdminSettingsTab } from "./AdminSettingsTab";

type TabKey = "orders" | "services" | "offers" | "settings";

export function AdminDashboardClient({
  initialUser,
  initialOrderQuery,
}: {
  initialUser: UserRecord | null;
  initialOrderQuery?: string;
}) {
  const [user, setUser] = useState<UserRecord | null>(initialUser);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState("");

  const [tab, setTab] = useState<TabKey>("orders");
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [telegramConfigured, setTelegramConfigured] = useState(false);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [services, setServices] = useState<ServiceWithPrice[]>([]);
  const [offers, setOffers] = useState<OfferRecord[]>([]);
  const [settings, setSettings] = useState<OfficeSettings | null>(null);

  const [search, setSearch] = useState(initialOrderQuery || "");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loadingData, setLoadingData] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);

  // Selected Order Modal
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [editStatus, setEditStatus] = useState<OrderStatus>("new");
  const [statusNote, setStatusNote] = useState("");
  const [editColor, setEditColor] = useState<PrintColor>("bw");
  const [editSides, setEditSides] = useState<PrintSides>("single");
  const [editCopies, setEditCopies] = useState(1);
  const [editPages, setEditPages] = useState(0);
  const [editExtraFee, setEditExtraFee] = useState(0);
  const [editInternalNotes, setEditInternalNotes] = useState("");
  const [payTotal, setPayTotal] = useState(0);
  const [payDeposit, setPayDeposit] = useState(0);
  const [payPaid, setPayPaid] = useState(0);
  const [payNotes, setPayNotes] = useState("");
  const [savingOrder, setSavingOrder] = useState(false);

  const notify = useCallback((msg: string, type: "success" | "error" = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  }, []);

  const loadAll = useCallback(async () => {
    setLoadingData(true);
    try {
      const [ovRes, ordRes, svcRes, offRes, setRes] = await Promise.all([
        fetch("/api/admin/overview"),
        fetch(
          `/api/admin/orders?search=${encodeURIComponent(search)}&status=${encodeURIComponent(statusFilter)}`
        ),
        fetch("/api/admin/services"),
        fetch("/api/admin/offers"),
        fetch("/api/admin/settings"),
      ]);

      if (ovRes.status === 401) {
        setUser(null);
        return;
      }

      if (ovRes.ok) {
        const d = await ovRes.json();
        setStats(d.stats);
        setTelegramConfigured(Boolean(d.telegram_configured));
        if (d.user) setUser(d.user);
      }
      if (ordRes.ok) {
        const d = await ordRes.json();
        setOrders(d.orders || []);
      }
      if (svcRes.ok) {
        const d = await svcRes.json();
        setServices(d.services || []);
      }
      if (offRes.ok) {
        const d = await offRes.json();
        setOffers(d.offers || []);
      }
      if (setRes.ok) {
        const d = await setRes.json();
        setSettings(d.settings || null);
      }
    } finally {
      setLoadingData(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    if (user) {
      loadAll();
    }
  }, [user, loadAll]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    setLoginLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || "بيانات الدخول غير صحيحة.");
        return;
      }
      setUser(data.user);
      setPassword("");
    } catch {
      setLoginError("تعذر الاتصال بالخادم.");
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setOrders([]);
    setStats(null);
  };

  const openOrderModal = async (orderId: number) => {
    const res = await fetch(`/api/admin/orders/${orderId}`);
    if (!res.ok) {
      notify("تعذر فتح تفاصيل الطلب.", "error");
      return;
    }
    const { order } = (await res.json()) as { order: OrderRecord };
    setSelectedOrder(order);
    setEditStatus(order.status);
    setStatusNote("");
    setEditColor(order.print_color);
    setEditSides(order.print_sides);
    setEditCopies(order.copies);
    setEditPages(order.pages_count);
    setEditExtraFee(order.extra_fee);
    setEditInternalNotes(order.internal_notes || "");
    setPayTotal(order.payment?.total_amount ?? order.total_price);
    setPayDeposit(order.payment?.deposit_amount ?? 0);
    setPayPaid(order.payment?.paid_amount ?? 0);
    setPayNotes(order.payment?.notes || "");
  };

  const saveOrderDetails = async () => {
    if (!selectedOrder) return;
    setSavingOrder(true);
    try {
      const res = await fetch(`/api/admin/orders/${selectedOrder.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: editStatus,
          status_note: statusNote,
          print_color: editColor,
          print_sides: editSides,
          copies: Number(editCopies) || 1,
          pages_count: Number(editPages) || 0,
          extra_fee: Number(editExtraFee) || 0,
          internal_notes: editInternalNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "تعذر تحديث الطلب.", "error");
        return;
      }
      setSelectedOrder(data.order);
      setPayTotal(data.order.payment?.total_amount ?? data.order.total_price);
      setStatusNote("");
      notify("تم حفظ تحديثات الطلب وحالته بنجاح.");
      await loadAll();
    } finally {
      setSavingOrder(false);
    }
  };

  const savePayment = async () => {
    if (!selectedOrder) return;
    setSavingOrder(true);
    try {
      const res = await fetch(`/api/admin/orders/${selectedOrder.id}/payment`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          total_amount: Math.max(0, Number(payTotal) || 0),
          deposit_amount: Math.max(0, Number(payDeposit) || 0),
          paid_amount: Math.max(0, Number(payPaid) || 0),
          notes: payNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "تعذر تسجيل الدفعة.", "error");
        return;
      }
      setSelectedOrder(data.order);
      setPayPaid(data.order.payment?.paid_amount ?? 0);
      notify("تم تسجيل الدفع وحساب المتبقي تلقائياً.");
      await loadAll();
    } finally {
      setSavingOrder(false);
    }
  };

  const deleteOrder = async (order: OrderRecord) => {
    if (
      !window.confirm(
        `تأكيد الحذف النهائي: هل أنت متأكد من حذف الطلب ${order.order_number} وجميع ملفاته المرفقة؟`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/admin/orders/${order.id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || "تعذر حذف الطلب.", "error");
      return;
    }
    setSelectedOrder(null);
    notify("تم حذف الطلب وملفاته بنجاح.");
    await loadAll();
  };

  // =========================================================================
  // Login Gate
  // =========================================================================
  if (!user) {
    return (
      <div className="section" style={{ paddingTop: 48 }}>
        <div className="container" style={{ maxWidth: 460 }}>
          <form onSubmit={handleLogin} className="card">
            <div style={{ textAlign: "center", marginBottom: 20 }}>
              <div
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 14,
                  background: "var(--navy-900)",
                  color: "var(--gold-400)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto 12px",
                }}
              >
                <Shield size={28} />
              </div>
              <h1 style={{ fontSize: "1.4rem", fontWeight: 800 }}>دخول لوحة الإدارة</h1>
              <p className="form-hint">لوحة إدارة مكتب اليمان للموبايل محمية ومخصصة للمصرح لهم فقط.</p>
            </div>

            {loginError && (
              <div className="alert alert-error" role="alert">
                <AlertCircle size={18} />
                <span>{loginError}</span>
              </div>
            )}

            <div className="form-group" style={{ marginBottom: 14 }}>
              <label htmlFor="admin_email" className="form-label">
                البريد الإلكتروني
              </label>
              <input
                id="admin_email"
                type="email"
                className="input"
                dir="ltr"
                placeholder="admin@alyaman.iq"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="form-group" style={{ marginBottom: 18 }}>
              <label htmlFor="admin_password" className="form-label">
                كلمة المرور
              </label>
              <input
                id="admin_password"
                type="password"
                className="input"
                dir="ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <button
              type="submit"
              className="btn btn-gold btn-lg"
              style={{ width: "100%" }}
              disabled={loginLoading}
              id="admin-login-btn"
            >
              {loginLoading ? <Loader2 size={18} /> : "تسجيل الدخول"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const isAdmin = user.role === "admin";

  return (
    <div className="container" style={{ paddingTop: 28, paddingBottom: 48 }}>
      {/* Admin Topbar */}
      <div className="toolbar" style={{ marginBottom: 22 }}>
        <div>
          <h1 style={{ fontSize: "1.55rem", fontWeight: 800 }}>
            لوحة تحكم مكتب اليمان للموبايل
          </h1>
          <p className="form-hint">
            مرحباً {user.name} · الصلاحية: {isAdmin ? "مدير النظام" : "موظف"}
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="btn btn-outline btn-sm" onClick={loadAll}>
            <RefreshCw size={15} />
            تحديث
          </button>
          <button type="button" className="btn btn-danger btn-sm" onClick={handleLogout}>
            <LogOut size={15} />
            تسجيل الخروج
          </button>
        </div>
      </div>

      {toast && (
        <div className={`alert ${toast.type === "error" ? "alert-error" : "alert-success"}`}>
          {toast.type === "error" ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* KPIs */}
      {stats && (
        <div className="kpi-grid">
          <div className="kpi-card">
            <span className="kpi-label">إجمالي الطلبات</span>
            <span className="kpi-value">{stats.total_orders}</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">الطلبات الجديدة</span>
            <span className="kpi-value">{stats.new_orders}</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">قيد التنفيذ</span>
            <span className="kpi-value">{stats.in_progress_orders}</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">جاهزة للاستلام</span>
            <span className="kpi-value">{stats.ready_orders}</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">الطلبات المكتملة</span>
            <span className="kpi-value">{stats.completed_orders}</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">إجمالي الإيرادات المسجلة</span>
            <span className="kpi-value gold">{formatIQD(stats.total_revenue)}</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">المبالغ غير المدفوعة</span>
            <span className="kpi-value">{formatIQD(stats.unpaid_amount)}</span>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="tabs-bar">
        <button
          type="button"
          className={`tab-btn${tab === "orders" ? " active" : ""}`}
          onClick={() => setTab("orders")}
        >
          <ClipboardList size={16} />
          الطلبات ({orders.length})
        </button>
        <button
          type="button"
          className={`tab-btn${tab === "services" ? " active" : ""}`}
          onClick={() => setTab("services")}
        >
          <Banknote size={16} />
          الخدمات والأسعار
        </button>
        <button
          type="button"
          className={`tab-btn${tab === "offers" ? " active" : ""}`}
          onClick={() => setTab("offers")}
        >
          <Tag size={16} />
          العروض والخصومات
        </button>
        <button
          type="button"
          className={`tab-btn${tab === "settings" ? " active" : ""}`}
          onClick={() => setTab("settings")}
        >
          <Settings size={16} />
          الإعدادات والموظفون
        </button>
      </div>

      {/* Tab Content */}
      {tab === "orders" && (
        <div>
          <div className="toolbar">
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", flex: 1 }}>
              <div style={{ position: "relative", minWidth: 240, flex: 1, maxWidth: 420 }}>
                <Search
                  size={16}
                  style={{
                    position: "absolute",
                    insetInlineStart: 12,
                    top: "50%",
                    transform: "translateY(-50%)",
                    color: "var(--text-muted)",
                  }}
                />
                <input
                  className="input"
                  style={{ paddingInlineStart: 36 }}
                  placeholder="بحث برقم الطلب أو اسم الزبون أو رقم الهاتف..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <select
                className="select"
                style={{ width: "auto", minWidth: 180 }}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">جميع الحالات</option>
                {ORDER_STATUS_LIST.map((st) => (
                  <option key={st} value={st}>
                    {ORDER_STATUS_META[st].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>رقم الطلب</th>
                  <th>الزبون والهاتف</th>
                  <th>الخدمة</th>
                  <th>التفاصيل</th>
                  <th>السعر / الدفع</th>
                  <th>الحالة</th>
                  <th>التاريخ</th>
                  <th>إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {loadingData && orders.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: "center", padding: 30 }}>
                      جارٍ تحميل الطلبات...
                    </td>
                  </tr>
                ) : orders.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: "center", padding: 30, color: "var(--text-muted)" }}>
                      لا توجد طلبات مطابقة حالياً.
                    </td>
                  </tr>
                ) : (
                  orders.map((ord) => (
                    <tr key={ord.id}>
                      <td>
                        <strong dir="ltr">{ord.order_number}</strong>
                      </td>
                      <td>
                        <div><strong>{ord.customer_name}</strong></div>
                        <div className="form-hint" dir="ltr" style={{ textAlign: "right" }}>
                          {ord.customer_phone}
                        </div>
                      </td>
                      <td>{ord.service_name}</td>
                      <td>
                        {ord.order_type === "sim" ? (
                          <span>{ord.sim_company} · {ord.sim_type}</span>
                        ) : (
                          <span>
                            {ord.pages_count} ص × {ord.copies} نسخة · {ord.files_count || 0} ملف
                          </span>
                        )}
                      </td>
                      <td>
                        <div>
                          <strong>
                            {ord.total_price > 0 ? formatIQD(ord.total_price) : "بالمكتب"}
                          </strong>
                        </div>
                        {ord.payment && (
                          <span className={`badge ${PAYMENT_STATUS_META[ord.payment.payment_status].badgeClass}`}>
                            {PAYMENT_STATUS_META[ord.payment.payment_status].label}
                          </span>
                        )}
                      </td>
                      <td>
                        <span className={`badge ${ORDER_STATUS_META[ord.status].badgeClass}`}>
                          {ORDER_STATUS_META[ord.status].label}
                        </span>
                      </td>
                      <td style={{ fontSize: "0.8rem" }}>{formatDateTimeAr(ord.created_at)}</td>
                      <td>
                        <div style={{ display: "flex", gap: 6 }}>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => openOrderModal(ord.id)}
                          >
                            <Eye size={14} />
                            إدارة
                          </button>
                          <Link
                            href={`/admin/orders/${ord.id}/receipt`}
                            target="_blank"
                            className="btn btn-outline btn-sm"
                            title="طباعة الوصل"
                          >
                            <Printer size={14} />
                          </Link>
                          {isAdmin && (
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => deleteOrder(ord)}
                              title="حذف الطلب"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "services" && (
        <AdminServicesTab
          services={services}
          isAdmin={isAdmin}
          onRefresh={loadAll}
          notify={notify}
        />
      )}

      {tab === "offers" && (
        <AdminOffersTab
          offers={offers}
          isAdmin={isAdmin}
          onRefresh={loadAll}
          notify={notify}
        />
      )}

      {tab === "settings" && settings && (
        <AdminSettingsTab
          settings={settings}
          telegramConfigured={telegramConfigured}
          isAdmin={isAdmin}
          onRefresh={loadAll}
          notify={notify}
        />
      )}

      {/* Order Details Modal */}
      {selectedOrder && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedOrder(null);
          }}
        >
          <div className="modal-content" role="dialog" aria-modal="true">
            <div className="modal-head">
              <div>
                <h2 style={{ fontSize: "1.25rem", fontWeight: 800 }}>
                  تفاصيل الطلب <span dir="ltr">{selectedOrder.order_number}</span>
                </h2>
                <div className="form-hint">
                  {selectedOrder.customer_name} · <span dir="ltr">{selectedOrder.customer_phone}</span> ·{" "}
                  {selectedOrder.service_name}
                </div>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <Link
                  href={`/admin/orders/${selectedOrder.id}/receipt`}
                  target="_blank"
                  className="btn btn-outline btn-sm"
                >
                  <Printer size={15} />
                  طباعة الوصل
                </Link>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setSelectedOrder(null)}
                  aria-label="إغلاق"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Attached Files */}
            {selectedOrder.files && selectedOrder.files.length > 0 && (
              <div style={{ marginBottom: 20 }}>
                <h3 style={{ fontSize: "0.98rem", fontWeight: 800, marginBottom: 8 }}>
                  الملفات المرفقة ({selectedOrder.files.length})
                </h3>
                <div className="file-list" style={{ marginTop: 0 }}>
                  {selectedOrder.files.map((f) => (
                    <div key={f.id} className="file-item">
                      <div className="file-info">
                        <FileText size={18} style={{ color: "var(--gold-500)" }} />
                        <div>
                          <div className="file-name">{f.original_name}</div>
                          <div className="file-meta">
                            {formatFileSize(f.file_size)} · {f.page_count} صفحة
                          </div>
                        </div>
                      </div>
                      <a
                        href={`/api/admin/files/${f.id}`}
                        className="btn btn-primary btn-sm"
                      >
                        <Download size={14} />
                        تنزيل
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedOrder.customer_notes && (
              <div className="alert alert-info">
                <span>
                  <strong>ملاحظات الزبون:</strong> {selectedOrder.customer_notes}
                </span>
              </div>
            )}

            {selectedOrder.order_type === "sim" && (
              <div className="alert alert-warn">
                <span>
                  <strong>بيانات الشريحة:</strong> {selectedOrder.sim_company} ·{" "}
                  {selectedOrder.sim_type} · {selectedOrder.sim_service} (التفعيل داخل المكتب فقط)
                </span>
              </div>
            )}

            {/* Status & Order Edit Section */}
            <div className="card" style={{ marginBottom: 16, background: "var(--bg-page)" }}>
              <h3 className="card-title">تحديث الحالة وتفاصيل الطلب</h3>
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">حالة الطلب</label>
                  <select
                    className="select"
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as OrderStatus)}
                  >
                    {ORDER_STATUS_LIST.map((st) => (
                      <option key={st} value={st}>
                        {ORDER_STATUS_META[st].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">ملاحظة تحديث الحالة (تظهر للزبون)</label>
                  <input
                    className="input"
                    placeholder="مثال: الملف جاهز للاستلام اليوم..."
                    value={statusNote}
                    onChange={(e) => setStatusNote(e.target.value)}
                  />
                </div>

                {selectedOrder.order_type === "print" && (
                  <>
                    <div className="form-group">
                      <label className="form-label">اللون</label>
                      <select
                        className="select"
                        value={editColor}
                        onChange={(e) => setEditColor(e.target.value as PrintColor)}
                      >
                        <option value="bw">{PRINT_COLOR_LABELS.bw}</option>
                        <option value="color">{PRINT_COLOR_LABELS.color}</option>
                      </select>
                    </div>
                    <div className="form-group">
                      <label className="form-label">وجه واحد / وجهين</label>
                      <select
                        className="select"
                        value={editSides}
                        onChange={(e) => setEditSides(e.target.value as PrintSides)}
                      >
                        <option value="single">{PRINT_SIDES_LABELS.single}</option>
                        <option value="double">{PRINT_SIDES_LABELS.double}</option>
                      </select>
                    </div>
                    <div className="form-group">
                      <label className="form-label">عدد الصفحات</label>
                      <input
                        type="number"
                        min={0}
                        className="input"
                        value={editPages}
                        onChange={(e) => setEditPages(Number(e.target.value) || 0)}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">عدد النسخ</label>
                      <input
                        type="number"
                        min={1}
                        className="input"
                        value={editCopies}
                        onChange={(e) => setEditCopies(Math.max(1, Number(e.target.value) || 1))}
                      />
                    </div>
                  </>
                )}

                <div className="form-group">
                  <label className="form-label">رسوم إضافية (تغليف/خدمة) — دينار</label>
                  <input
                    type="number"
                    min={0}
                    className="input"
                    value={editExtraFee}
                    onChange={(e) => setEditExtraFee(Math.max(0, Number(e.target.value) || 0))}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">ملخص الوحدات الحالية</label>
                  <div className="input" style={{ background: "var(--bg-subtle)" }}>
                    {selectedOrder.physical_sheets} ورقة · {PRICING_BASIS_LABELS[selectedOrder.pricing_basis]}
                  </div>
                </div>

                <div className="form-group full">
                  <label className="form-label">ملاحظات داخلية للإدارة فقط (لا تظهر للزبون)</label>
                  <textarea
                    className="textarea"
                    value={editInternalNotes}
                    onChange={(e) => setEditInternalNotes(e.target.value)}
                  />
                </div>
              </div>

              <button
                type="button"
                className="btn btn-primary"
                style={{ marginTop: 14 }}
                onClick={saveOrderDetails}
                disabled={savingOrder}
              >
                {savingOrder ? "جارٍ الحفظ..." : "حفظ الحالة والتعديلات"}
              </button>
            </div>

            {/* Payments Section */}
            <div className="card" style={{ marginBottom: 16, background: "var(--bg-page)" }}>
              <h3 className="card-title">إدارة الدفع (نقداً داخل المكتب)</h3>
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">المبلغ الكلي (دينار)</label>
                  <input
                    type="number"
                    min={0}
                    className="input"
                    value={payTotal}
                    onChange={(e) => setPayTotal(Math.max(0, Number(e.target.value) || 0))}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">العربون (دينار)</label>
                  <input
                    type="number"
                    min={0}
                    className="input"
                    value={payDeposit}
                    onChange={(e) => setPayDeposit(Math.max(0, Number(e.target.value) || 0))}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">المبلغ المدفوع فعلياً (دينار)</label>
                  <input
                    type="number"
                    min={0}
                    className="input"
                    value={payPaid}
                    onChange={(e) => setPayPaid(Math.max(0, Number(e.target.value) || 0))}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">المتبقي (يُحسب تلقائياً)</label>
                  <div className="input" style={{ background: "var(--bg-subtle)", fontWeight: 800 }}>
                    {formatIQD(Math.max(0, payTotal - Math.max(payPaid, payDeposit)))}
                  </div>
                </div>
                <div className="form-group full">
                  <label className="form-label">ملاحظات الدفع</label>
                  <input
                    className="input"
                    value={payNotes}
                    onChange={(e) => setPayNotes(e.target.value)}
                  />
                </div>
              </div>
              <button
                type="button"
                className="btn btn-gold"
                style={{ marginTop: 14 }}
                onClick={savePayment}
                disabled={savingOrder}
              >
                تسجيل المبلغ المدفوع وتحديث الوصل
              </button>
            </div>

            {isAdmin && (
              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => deleteOrder(selectedOrder)}
                >
                  <Trash2 size={14} />
                  حذف الطلب نهائياً
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
