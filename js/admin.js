/**
 * لوحة تحكم المدير الكاملة (12 قسماً + رسوم بيانية Canvas بدون أي Framework)
 */
(async function () {
  const loginView = document.getElementById("admin-login-view");
  const appView = document.getElementById("admin-app");
  if (!loginView || !appView) return;

  const modeNotice = document.getElementById("admin-mode-notice");
  const loginError = document.getElementById("admin-login-error");
  const loginForm = document.getElementById("admin-login-form");
  const localBox = document.getElementById("local-preview-box");
  const localEnterBtn = document.getElementById("local-preview-enter-btn");
  const backendBadge = document.getElementById("admin-backend-badge");
  const userLabel = document.getElementById("admin-user-label");
  const sectionTitle = document.getElementById("admin-section-title");
  const contentEl = document.getElementById("admin-content");
  const toastEl = document.getElementById("admin-toast");
  const modal = document.getElementById("order-modal");
  const modalTitle = document.getElementById("modal-order-title");
  const modalSub = document.getElementById("modal-order-sub");
  const modalBody = document.getElementById("modal-order-body");

  const esc = window.YamanMain.esc;
  const fmtIQD = window.YamanMain.formatIQD;
  const fmtDT = window.YamanMain.formatDateTime;

  const SECTION_TITLES = {
    dashboard: "الرئيسية والإحصائيات",
    all_orders: "جميع الطلبات",
    new_orders: "الطلبات الجديدة",
    paid_orders: "الطلبات المدفوعة",
    in_progress_orders: "الطلبات قيد التنفيذ",
    ready_orders: "الطلبات الجاهزة للاستلام",
    delivered_orders: "الطلبات المكتملة",
    pricing: "إدارة الأسعار",
    services: "إدارة الخدمات",
    customers: "إدارة الزبائن",
    payments: "إدارة المدفوعات",
    settings: "إعدادات الموقع",
  };

  let currentSection = "dashboard";
  let cache = { orders: [], services: [], pricing: [], customers: [], payments: [], settings: {} };
  let searchQuery = "";
  let dateFilter = "";
  let statusFilter = "all";

  if (window.YamanDB.isSupabaseConfigured) {
    modeNotice.textContent = "متصل بـ Supabase Auth وقاعدة البيانات السحابية.";
    localBox.classList.add("hidden");
  } else {
    modeNotice.className = "alert alert-warn";
    modeNotice.textContent = "Supabase غير مربوط بعد في js/config.js — لا توجد كلمة مرور مخزنة في المتصفح. يمكنك الدخول بوضع المعاينة المحلية لاختبار الواجهة.";
    localBox.classList.remove("hidden");
  }

  function toast(msg, type = "success") {
    toastEl.className = `alert alert-${type}`;
    toastEl.textContent = msg;
    toastEl.classList.remove("hidden");
    setTimeout(() => toastEl.classList.add("hidden"), 3500);
  }

  async function checkSessionAndStart() {
    const session = await window.YamanDB.getSession();
    if (!session) {
      loginView.classList.remove("hidden");
      appView.classList.add("hidden");
      return;
    }
    loginView.classList.add("hidden");
    appView.classList.remove("hidden");
    userLabel.textContent = session.user.email || "المدير";
    backendBadge.textContent =
      session.mode === "supabase"
        ? "الوضع: متصل فعلياً بقاعدة بيانات Supabase والتخزين الخاص"
        : "الوضع: معاينة محلية (localStorage + IndexedDB) — أضف مفاتيح Supabase في js/config.js للربط السحابي الدائم";
    await reloadData();
  }

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    loginError.classList.add("hidden");
    const email = document.getElementById("admin-email").value.trim();
    const pass = document.getElementById("admin-password").value;
    try {
      await window.YamanDB.signInAdmin(email, pass);
      await checkSessionAndStart();
    } catch (err) {
      loginError.textContent = err.message || "بيانات الدخول غير صحيحة.";
      loginError.classList.remove("hidden");
    }
  });

  localEnterBtn.addEventListener("click", async () => {
    window.YamanDB.enterLocalPreviewAdmin();
    await checkSessionAndStart();
  });

  document.getElementById("admin-logout-btn").addEventListener("click", async () => {
    await window.YamanDB.signOutAdmin();
    await checkSessionAndStart();
  });

  document.getElementById("admin-refresh-btn").addEventListener("click", reloadData);
  document.getElementById("modal-close-btn").addEventListener("click", () => modal.classList.add("hidden"));
  modal.addEventListener("click", (e) => {
    if (e.target === modal) modal.classList.add("hidden");
  });

  document.querySelectorAll("#admin-nav .admin-nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#admin-nav .admin-nav-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      currentSection = btn.getAttribute("data-section");
      sectionTitle.textContent = SECTION_TITLES[currentSection] || "";
      renderCurrentSection();
    });
  });

  async function reloadData() {
    try {
      const [orders, services, pricing, customers, payments, settings] = await Promise.all([
        window.YamanDB.getAllOrdersAdmin(),
        window.YamanDB.getServices(true),
        window.YamanDB.getPricingRows(),
        window.YamanDB.getCustomersAdmin(),
        window.YamanDB.getPaymentsAdmin(),
        window.YamanDB.getSettings(),
      ]);
      cache = { orders, services, pricing, customers, payments, settings };
      updateCounts();
      renderCurrentSection();
    } catch (err) {
      toast(err.message || "تعذر تحميل بيانات الإدارة.", "error");
    }
  }

  function updateCounts() {
    const o = cache.orders;
    document.getElementById("cnt-all").textContent = o.length;
    document.getElementById("cnt-new").textContent = o.filter((x) => x.status === "new").length;
    document.getElementById("cnt-paid").textContent = o.filter((x) => x.status === "paid" || x.payment_status === "paid").length;
    document.getElementById("cnt-progress").textContent = o.filter((x) => x.status === "in_progress").length;
    document.getElementById("cnt-ready").textContent = o.filter((x) => x.status === "ready").length;
    document.getElementById("cnt-delivered").textContent = o.filter((x) => x.status === "delivered").length;
  }

  // ---------- Pure Canvas Bar Chart (Zero Frameworks) ----------
  function drawBarChart(canvasId, labels, values, barColor) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth || 440;
    const height = 220;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const pad = { top: 20, right: 16, bottom: 38, left: 48 };
    const cw = width - pad.left - pad.right;
    const ch = height - pad.top - pad.bottom;
    const maxVal = Math.max(100, ...values);

    // Grid lines
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    ctx.fillStyle = "#64748b";
    ctx.font = "11px Cairo, sans-serif";
    ctx.textAlign = "right";
    for (let i = 0; i <= 4; i++) {
      const y = pad.top + (ch * i) / 4;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(width - pad.right, y);
      ctx.stroke();
      const val = Math.round(maxVal - (maxVal * i) / 4);
      ctx.fillText(String(val), pad.left - 6, y + 4);
    }

    const slot = cw / Math.max(1, values.length);
    const barW = Math.min(38, slot * 0.6);
    ctx.textAlign = "center";
    values.forEach((v, i) => {
      const bh = (v / maxVal) * ch;
      const x = pad.left + i * slot + (slot - barW) / 2;
      const y = pad.top + ch - bh;
      ctx.fillStyle = barColor;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(x, y, barW, Math.max(bh, 2), [5, 5, 0, 0]) : ctx.rect(x, y, barW, Math.max(bh, 2));
      ctx.fill();
      ctx.fillStyle = "#334155";
      ctx.fillText(labels[i], x + barW / 2, height - 14);
    });
  }

  function renderDashboard() {
    const o = cache.orders;
    const active = o.filter((x) => x.status !== "cancelled");
    const totalSales = active.reduce((s, x) => s + (Number(x.total_amount) || 0), 0);
    const paidTotal = active
      .filter((x) => x.payment_status === "paid" || x.status === "paid" || x.status === "delivered")
      .reduce((s, x) => s + (Number(x.total_amount) || 0), 0);
    const unpaidTotal = Math.max(0, totalSales - paidTotal);

    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const monthStr = now.toISOString().slice(0, 7);
    const dailySales = active.filter((x) => (x.created_at || "").startsWith(todayStr)).reduce((s, x) => s + (Number(x.total_amount) || 0), 0);
    const monthlySales = active.filter((x) => (x.created_at || "").startsWith(monthStr)).reduce((s, x) => s + (Number(x.total_amount) || 0), 0);

    contentEl.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-card"><div class="kpi-label">إجمالي الطلبات</div><div class="kpi-value">${o.length}</div></div>
        <div class="kpi-card"><div class="kpi-label">الطلبات الجديدة</div><div class="kpi-value">${o.filter((x) => x.status === "new").length}</div></div>
        <div class="kpi-card"><div class="kpi-label">الطلبات المكتملة</div><div class="kpi-value">${o.filter((x) => x.status === "delivered").length}</div></div>
        <div class="kpi-card"><div class="kpi-label">الطلبات الملغاة</div><div class="kpi-value">${o.filter((x) => x.status === "cancelled").length}</div></div>
        <div class="kpi-card"><div class="kpi-label">إجمالي المبيعات</div><div class="kpi-value gold">${fmtIQD(totalSales)}</div></div>
        <div class="kpi-card"><div class="kpi-label">المبالغ المدفوعة</div><div class="kpi-value">${fmtIQD(paidTotal)}</div></div>
        <div class="kpi-card"><div class="kpi-label">المبالغ غير المدفوعة</div><div class="kpi-value">${fmtIQD(unpaidTotal)}</div></div>
        <div class="kpi-card"><div class="kpi-label">مبيعات اليوم / الشهر</div><div class="kpi-value" style="font-size:1.05rem;">${fmtIQD(dailySales)} / ${fmtIQD(monthlySales)}</div></div>
      </div>

      <div class="charts-grid">
        <div class="card chart-card">
          <h2 class="card-title">المبيعات اليومية (آخر 7 أيام — IQD)</h2>
          <canvas id="daily-sales-chart"></canvas>
        </div>
        <div class="card chart-card">
          <h2 class="card-title">المبيعات الشهرية (آخر 6 أشهر — IQD)</h2>
          <canvas id="monthly-sales-chart"></canvas>
        </div>
      </div>
    `;

    // Build last 7 days buckets
    const dLabels = [];
    const dVals = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      dLabels.push(iso.slice(5));
      dVals.push(active.filter((x) => (x.created_at || "").startsWith(iso)).reduce((s, x) => s + (Number(x.total_amount) || 0), 0));
    }
    drawBarChart("daily-sales-chart", dLabels, dVals, "#0b192c");

    // Build last 6 months buckets
    const mLabels = [];
    const mVals = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const iso = d.toISOString().slice(0, 7);
      mLabels.push(iso);
      mVals.push(active.filter((x) => (x.created_at || "").startsWith(iso)).reduce((s, x) => s + (Number(x.total_amount) || 0), 0));
    }
    drawBarChart("monthly-sales-chart", mLabels, mVals, "#c8a24a");
  }

  function renderOrdersSection(presetStatus) {
    let list = [...cache.orders];
    if (presetStatus === "paid") list = list.filter((o) => o.status === "paid" || o.payment_status === "paid");
    else if (presetStatus) list = list.filter((o) => o.status === presetStatus);
    else if (statusFilter !== "all") list = list.filter((o) => o.status === statusFilter);

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const digits = window.YamanDB.normalizePhone(q);
      list = list.filter(
        (o) =>
          String(o.order_number).toLowerCase().includes(q) ||
          String(o.customer_name).toLowerCase().includes(q) ||
          (digits.length >= 3 && window.YamanDB.normalizePhone(o.customer_phone).includes(digits))
      );
    }
    if (dateFilter) {
      list = list.filter((o) => (o.created_at || "").startsWith(dateFilter));
    }

    contentEl.innerHTML = `
      <div class="toolbar">
        <div style="display:flex;flex-wrap:wrap;gap:8px;flex:1;">
          <input id="adm-search" class="input" style="max-width:280px;" placeholder="بحث برقم الطلب أو الهاتف أو الاسم..." value="${esc(searchQuery)}" />
          <input id="adm-date" type="date" class="input" style="max-width:170px;" value="${esc(dateFilter)}" />
          ${
            !presetStatus
              ? `<select id="adm-status-filter" class="select" style="max-width:180px;">
                  <option value="all"${statusFilter === "all" ? " selected" : ""}>جميع الحالات</option>
                  ${Object.entries(window.YamanMain.STATUS_LABELS)
                    .map(([k, v]) => `<option value="${k}"${statusFilter === k ? " selected" : ""}>${v}</option>`)
                    .join("")}
                </select>`
              : ""
          }
        </div>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>رقم الطلب</th>
              <th>الزبون / الهاتف</th>
              <th>الخدمة</th>
              <th>الصفحات / النسخ</th>
              <th>المبلغ</th>
              <th>الدفع</th>
              <th>الحالة</th>
              <th>التاريخ</th>
              <th>إجراء</th>
            </tr>
          </thead>
          <tbody>
            ${
              list.length === 0
                ? `<tr><td colspan="9" class="text-center" style="padding:28px;color:var(--text-muted);">لا توجد طلبات مطابقة حالياً.</td></tr>`
                : list
                    .map(
                      (o) => `
                  <tr>
                    <td><strong class="ltr">${esc(o.order_number)}</strong></td>
                    <td><strong>${esc(o.customer_name)}</strong><div class="form-hint ltr">${esc(o.customer_phone)}</div></td>
                    <td>${esc(o.service_name)}</td>
                    <td>${o.total_pages} ص · ${o.physical_sheets} ورقة × ${o.copies}</td>
                    <td><strong>${fmtIQD(o.total_amount)}</strong></td>
                    <td>${esc(window.YamanMain.paymentStatusLabel(o.payment_status))}</td>
                    <td><span class="badge badge-${esc(o.status)}">${esc(window.YamanMain.statusLabel(o.status))}</span></td>
                    <td style="font-size:0.8rem;">${fmtDT(o.created_at)}</td>
                    <td><button type="button" class="btn btn-outline btn-sm" data-open-order="${o.id}">التفاصيل</button></td>
                  </tr>
                `
                    )
                    .join("")
            }
          </tbody>
        </table>
      </div>
    `;

    document.getElementById("adm-search")?.addEventListener("input", (e) => {
      searchQuery = e.target.value;
      renderOrdersSection(presetStatus);
    });
    document.getElementById("adm-date")?.addEventListener("change", (e) => {
      dateFilter = e.target.value;
      renderOrdersSection(presetStatus);
    });
    document.getElementById("adm-status-filter")?.addEventListener("change", (e) => {
      statusFilter = e.target.value;
      renderOrdersSection(presetStatus);
    });
    contentEl.querySelectorAll("[data-open-order]").forEach((b) => {
      b.addEventListener("click", () => openOrderModal(Number(b.getAttribute("data-open-order"))));
    });
  }

  async function openOrderModal(orderId) {
    const order = cache.orders.find((o) => Number(o.id) === Number(orderId));
    if (!order) return;
    const items = await window.YamanDB.getOrderItemsAdmin(order.id);
    const waReadyUrl = window.YamanMain.toWaUrl(
      order.customer_phone,
      `السلام عليكم ${order.customer_name}، طلبكم رقم ${order.order_number} من ${cache.settings.office_name || "مكتب اليمان للموبايل"} أصبح جاهزاً للاستلام. المبلغ: ${fmtIQD(order.total_amount)}`
    );

    modalTitle.innerHTML = `تفاصيل الطلب <span class="ltr">${esc(order.order_number)}</span>`;
    modalSub.textContent = `${order.customer_name} · ${order.customer_phone} · ${order.service_name}`;

    modalBody.innerHTML = `
      <div class="form-grid" style="margin-bottom:16px;">
        <div class="card" style="background:var(--bg-page);padding:14px;">
          <div class="invoice-row"><span>الورق / الوجهين</span><strong>${esc(order.paper_size)} · ${order.print_sides === "double" ? "وجهان" : "وجه واحد"}</strong></div>
          <div class="invoice-row"><span>الصفحات / الأوراق / النسخ</span><strong>${order.total_pages} ص · ${order.physical_sheets} ورقة · ${order.copies} نسخة</strong></div>
          <div class="invoice-row"><span>تدبيس / ترتيب</span><strong>${order.staple ? "نعم" : "لا"} / ${order.collate ? "نعم" : "لا"}</strong></div>
          ${order.page_range ? `<div class="invoice-row"><span>نطاق الصفحات</span><strong class="ltr">${esc(order.page_range)}</strong></div>` : ""}
        </div>
        <div class="card" style="background:var(--bg-page);padding:14px;">
          <div class="invoice-row"><span>سعر الوحدة (مثبت)</span><strong>${fmtIQD(order.unit_price_snapshot)}</strong></div>
          <div class="invoice-row"><span>تكلفة الطباعة</span><strong>${fmtIQD(order.print_cost)}</strong></div>
          <div class="invoice-row"><span>رسوم إضافية</span><strong>${fmtIQD(order.extra_fee)}</strong></div>
          <div class="invoice-row"><span>المبلغ الإجمالي</span><strong>${fmtIQD(order.total_amount)}</strong></div>
        </div>
      </div>

      ${order.customer_notes ? `<div class="alert alert-info"><strong>ملاحظات الزبون:</strong> ${esc(order.customer_notes)}</div>` : ""}

      <div style="margin-bottom:18px;">
        <h3 style="font-weight:800;font-size:0.98rem;margin-bottom:8px;">الملفات المرفقة (${items.length})</h3>
        <div id="modal-files-list" class="file-list" style="margin-top:0;">
          ${items.length === 0 ? `<div class="form-hint">لا توجد ملفات مرفقة.</div>` : ""}
        </div>
      </div>

      <div class="card" style="background:var(--bg-page);">
        <h3 class="card-title">تحديث الحالة والملاحظات الإدارية</h3>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">حالة الطلب</label>
            <select id="m-status" class="select">
              ${Object.entries(window.YamanMain.STATUS_LABELS)
                .map(([k, v]) => `<option value="${k}"${order.status === k ? " selected" : ""}>${v}</option>`)
                .join("")}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">حالة الدفع</label>
            <select id="m-pay-status" class="select">
              ${Object.entries(window.YamanMain.PAYMENT_STATUS_LABELS)
                .map(([k, v]) => `<option value="${k}"${order.payment_status === k ? " selected" : ""}>${v}</option>`)
                .join("")}
            </select>
          </div>
          <div class="form-group full">
            <label class="form-label">ملاحظة تحديث للزبون (تظهر في صفحة التتبع)</label>
            <input id="m-status-note" class="input" placeholder="مثال: الطلب قيد الطباعة / جاهز للاستلام..." />
          </div>
          <div class="form-group full">
            <label class="form-label">ملاحظات إدارية خاصة (لا تظهر للزبون)</label>
            <textarea id="m-admin-notes" class="textarea">${esc(order.admin_notes || "")}</textarea>
          </div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:14px;">
          <button type="button" id="m-save-btn" class="btn btn-primary">حفظ التحديثات</button>
          <a href="${esc(waReadyUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp">إرسال إشعار جاهزية عبر واتساب</a>
        </div>
      </div>
    `;

    // تعبئة أزرار تحميل الملفات بأمان (روابط مؤقتة في Supabase أو Blob محلي)
    const filesContainer = document.getElementById("modal-files-list");
    for (const item of items) {
      const row = document.createElement("div");
      row.className = "file-item";
      row.innerHTML = `
        <div class="file-left">
          <div class="file-thumb">${item.mime_type === "application/pdf" ? "PDF" : "IMG"}</div>
          <div>
            <div class="file-name">${esc(item.file_name)}</div>
            <div class="file-meta">${window.YamanMain.formatFileSize(item.file_size)} · ${item.pages_count} صفحة</div>
          </div>
        </div>
      `;
      const dlBtn = document.createElement("button");
      dlBtn.type = "button";
      dlBtn.className = "btn btn-gold btn-sm";
      dlBtn.textContent = "تنزيل / عرض";
      dlBtn.addEventListener("click", async () => {
        try {
          const url = await window.YamanDB.getFileDownloadUrlAdmin(item);
          if (!url) return toast("الملف غير متوفر في هذه الجلسة المحلية.", "error");
          const a = document.createElement("a");
          a.href = url;
          a.download = item.file_name;
          a.target = "_blank";
          a.rel = "noopener";
          a.click();
        } catch (err) {
          toast(err.message || "تعذر إنشاء رابط تحميل الملف.", "error");
        }
      });
      row.appendChild(dlBtn);
      filesContainer.appendChild(row);
    }

    document.getElementById("m-save-btn").addEventListener("click", async () => {
      try {
        await window.YamanDB.updateOrderAdmin(order.id, {
          status: document.getElementById("m-status").value,
          payment_status: document.getElementById("m-pay-status").value,
          status_note: document.getElementById("m-status-note").value.trim(),
          admin_notes: document.getElementById("m-admin-notes").value.trim(),
        });
        toast("تم تحديث الطلب بنجاح.");
        modal.classList.add("hidden");
        await reloadData();
      } catch (err) {
        toast(err.message || "تعذر تحديث الطلب.", "error");
      }
    });

    modal.classList.remove("hidden");
  }

  function renderPricingSection() {
    contentEl.innerHTML = `
      <div class="alert alert-info">عند تعديل أي سعر يتم تطبيقه على <strong>الطلبات الجديدة فقط</strong>، ولا تتغير أسعار الطلبات القديمة المؤكدة.</div>
      <div class="card">
        <div class="form-grid">
          ${cache.pricing
            .map(
              (r) => `
            <div class="form-group">
              <label class="form-label">${esc(r.label_ar)}</label>
              <div style="display:flex;gap:8px;">
                <input type="number" min="0" class="input" data-price-key="${esc(r.key)}" value="${Number(r.amount_iqd) || 0}" />
                <button type="button" class="btn btn-primary btn-sm" data-save-price="${esc(r.key)}">حفظ</button>
              </div>
              <span class="form-hint">${esc(r.description_ar || "")}</span>
            </div>
          `
            )
            .join("")}
        </div>
      </div>
    `;
    contentEl.querySelectorAll("[data-save-price]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const key = btn.getAttribute("data-save-price");
        const input = contentEl.querySelector(`[data-price-key="${key}"]`);
        try {
          await window.YamanDB.updatePricing(key, Number(input.value) || 0);
          toast("تم حفظ السعر الجديد في قاعدة البيانات.");
          await reloadData();
        } catch (err) {
          toast(err.message || "تعذر حفظ السعر.", "error");
        }
      });
    });
  }

  function renderServicesSection() {
    contentEl.innerHTML = `
      <div class="card" style="margin-bottom:18px;">
        <h2 class="card-title">إضافة خدمة جديدة</h2>
        <form id="new-service-form" class="form-grid">
          <div class="form-group"><label class="form-label">اسم الخدمة *</label><input id="ns-name" class="input" required /></div>
          <div class="form-group">
            <label class="form-label">النوع</label>
            <select id="ns-type" class="select">
              <option value="bw">طباعة أبيض وأسود</option>
              <option value="color">طباعة ملونة</option>
              <option value="copy">استنساخ</option>
              <option value="booklet">طباعة ملازم</option>
              <option value="photo">سحب صور</option>
              <option value="other">خدمات أخرى</option>
            </select>
          </div>
          <div class="form-group full"><label class="form-label">الوصف المختصر</label><input id="ns-desc" class="input" /></div>
          <div class="form-group full"><button type="submit" class="btn btn-gold">إضافة الخدمة</button></div>
        </form>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>الخدمة</th><th>النوع</th><th>الحالة</th><th>إجراء</th></tr></thead>
          <tbody>
            ${cache.services
              .map(
                (s) => `
              <tr>
                <td><strong>${esc(s.name_ar)}</strong><div class="form-hint">${esc(s.description_ar)}</div></td>
                <td>${esc(s.service_type)}</td>
                <td><span class="badge ${s.is_active ? "badge-ready" : "badge-cancelled"}">${s.is_active ? "فعالة" : "موقوفة"}</span></td>
                <td><button type="button" class="btn btn-outline btn-sm" data-toggle-svc="${s.id}">${s.is_active ? "إيقاف" : "تفعيل"}</button></td>
              </tr>
            `
              )
              .join("")}
          </tbody>
        </table>
      </div>
    `;
    document.getElementById("new-service-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      await window.YamanDB.saveService({
        name_ar: document.getElementById("ns-name").value.trim(),
        service_type: document.getElementById("ns-type").value,
        description_ar: document.getElementById("ns-desc").value.trim(),
        icon_key: "layers",
        is_active: true,
        sort_order: cache.services.length + 1,
      });
      toast("تمت إضافة الخدمة الجديدة.");
      await reloadData();
    });
    contentEl.querySelectorAll("[data-toggle-svc]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const s = cache.services.find((x) => Number(x.id) === Number(btn.getAttribute("data-toggle-svc")));
        if (!s) return;
        await window.YamanDB.saveService({ ...s, is_active: !s.is_active });
        toast(s.is_active ? "تم إيقاف الخدمة." : "تم تفعيل الخدمة.");
        await reloadData();
      });
    });
  }

  function renderCustomersSection() {
    contentEl.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>الاسم الكامل</th><th>رقم الهاتف</th><th>تاريخ التسجيل</th><th>تواصل</th></tr></thead>
          <tbody>
            ${
              cache.customers.length === 0
                ? `<tr><td colspan="4" class="text-center" style="padding:26px;color:var(--text-muted);">لا يوجد زبائن مسجلون بعد.</td></tr>`
                : cache.customers
                    .map(
                      (c) => `
                  <tr>
                    <td><strong>${esc(c.full_name)}</strong></td>
                    <td class="ltr">${esc(c.phone)}</td>
                    <td>${fmtDT(c.created_at)}</td>
                    <td><a href="${esc(window.YamanMain.toWaUrl(c.phone, "السلام عليكم"))}" target="_blank" rel="noopener" class="btn btn-whatsapp btn-sm">واتساب</a></td>
                  </tr>
                `
                    )
                    .join("")
            }
          </tbody>
        </table>
      </div>
    `;
  }

  function renderPaymentsSection() {
    contentEl.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>رقم الطلب</th><th>الوسيلة</th><th>المبلغ</th><th>الحالة</th><th>المرجع</th><th>التاريخ</th></tr></thead>
          <tbody>
            ${
              cache.payments.length === 0
                ? `<tr><td colspan="6" class="text-center" style="padding:26px;color:var(--text-muted);">لا توجد معاملات دفع مسجلة بعد.</td></tr>`
                : cache.payments
                    .map(
                      (p) => `
                  <tr>
                    <td><strong class="ltr">${esc(p.order_number)}</strong></td>
                    <td>${esc(window.YamanMain.paymentMethodLabel(p.method))}</td>
                    <td><strong>${fmtIQD(p.amount_iqd)}</strong></td>
                    <td>${esc(window.YamanMain.paymentStatusLabel(p.status))}</td>
                    <td>${esc(p.provider_reference || "-")}</td>
                    <td>${fmtDT(p.created_at)}</td>
                  </tr>
                `
                    )
                    .join("")
            }
          </tbody>
        </table>
      </div>
    `;
  }

  function renderSettingsSection() {
    const s = cache.settings;
    contentEl.innerHTML = `
      <form id="settings-form" class="card">
        <div class="form-grid">
          <div class="form-group"><label class="form-label">اسم المكتب</label><input id="st-name" class="input" value="${esc(s.office_name || "")}" /></div>
          <div class="form-group"><label class="form-label">رقم الهاتف الأول</label><input id="st-phone" class="input ltr" style="text-align:right;" value="${esc(s.phone || "")}" /></div>
          <div class="form-group"><label class="form-label">رقم الهاتف الثاني</label><input id="st-phone2" class="input ltr" style="text-align:right;" value="${esc(s.phone2 || "")}" /></div>
          <div class="form-group"><label class="form-label">رقم واتساب</label><input id="st-wa" class="input ltr" style="text-align:right;" value="${esc(s.whatsapp || "")}" /></div>
          <div class="form-group full"><label class="form-label">العنوان</label><input id="st-address" class="input" value="${esc(s.address || "")}" /></div>
          <div class="form-group full"><label class="form-label">ساعات العمل</label><input id="st-hours" class="input" value="${esc(s.hours || "")}" /></div>
          <div class="form-group full"><label class="form-label">رابط خرائط Google</label><input id="st-maps" class="input ltr" style="text-align:right;" value="${esc(s.maps_url || "")}" /></div>
        </div>
        <button type="submit" class="btn btn-gold mt-16">حفظ الإعدادات</button>
      </form>
    `;
    document.getElementById("settings-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await window.YamanDB.saveSettings({
          office_name: document.getElementById("st-name").value.trim(),
          phone: document.getElementById("st-phone").value.trim(),
          phone2: document.getElementById("st-phone2").value.trim(),
          whatsapp: document.getElementById("st-wa").value.trim(),
          address: document.getElementById("st-address").value.trim(),
          hours: document.getElementById("st-hours").value.trim(),
          maps_url: document.getElementById("st-maps").value.trim(),
        });
        toast("تم حفظ إعدادات الموقع بنجاح.");
        await reloadData();
      } catch (err) {
        toast(err.message || "تعذر حفظ الإعدادات.", "error");
      }
    });
  }

  function renderCurrentSection() {
    switch (currentSection) {
      case "dashboard": return renderDashboard();
      case "all_orders": return renderOrdersSection(null);
      case "new_orders": return renderOrdersSection("new");
      case "paid_orders": return renderOrdersSection("paid");
      case "in_progress_orders": return renderOrdersSection("in_progress");
      case "ready_orders": return renderOrdersSection("ready");
      case "delivered_orders": return renderOrdersSection("delivered");
      case "pricing": return renderPricingSection();
      case "services": return renderServicesSection();
      case "customers": return renderCustomersSection();
      case "payments": return renderPaymentsSection();
      case "settings": return renderSettingsSection();
      default: return renderDashboard();
    }
  }

  await checkSessionAndStart();
})();
