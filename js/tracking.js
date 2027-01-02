/**
 * صفحة تتبع الطلبات — مكتب اليمان للموبايل
 */
(async function () {
  const form = document.getElementById("tracking-form");
  if (!form) return;

  const orderInput = document.getElementById("track-order-number");
  const phoneInput = document.getElementById("track-phone");
  const errBox = document.getElementById("track-error");
  const resultBox = document.getElementById("track-result");

  async function lookup(orderNum, phone) {
    errBox.classList.add("hidden");
    resultBox.classList.add("hidden");

    const order = await window.YamanDB.trackOrder(orderNum, phone);
    if (!order) {
      errBox.textContent = "لم يتم العثور على طلب يطابق رقم الطلب ورقم الهاتف المدخلين.";
      errBox.classList.remove("hidden");
      return;
    }

    const history = Array.isArray(order.status_history) ? order.status_history : [];
    const esc = window.YamanMain.esc;
    const isPaid = order.payment_status === "paid" || order.status === "paid";
    const paidBanner = isPaid
      ? `<div class="alert alert-success" style="font-size:1rem;text-align:center;"><strong>✓ تم دفع مبلغك بنجاح</strong> — تم تأكيد استلام ${esc(window.YamanMain.formatIQD(order.total_amount))} للطلب رقم <span class="ltr">${esc(order.order_number)}</span>.</div>`
      : "";
    resultBox.innerHTML = `
      ${paidBanner}
      <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;padding-bottom:14px;margin-bottom:14px;border-bottom:1px solid var(--border);">
        <div>
          <div class="form-hint">رقم الطلب</div>
          <div class="ltr" style="font-size:1.35rem;font-weight:800;">${esc(order.order_number)}</div>
        </div>
        <span class="badge badge-${esc(order.status)}" style="font-size:0.9rem;padding:6px 14px;">${esc(window.YamanMain.statusLabel(order.status))}</span>
      </div>
      <div class="form-grid" style="margin-bottom:18px;">
        <div>
          <div class="invoice-row"><span>الزبون</span><strong>${esc(order.customer_name)}</strong></div>
          <div class="invoice-row"><span>الخدمة</span><strong>${esc(order.service_name)}</strong></div>
          <div class="invoice-row"><span>حجم الورق / الوجهين</span><strong>${esc(order.paper_size)} · ${order.print_sides === "double" ? "وجهان" : "وجه واحد"}</strong></div>
          <div class="invoice-row"><span>الصفحات / الأوراق / النسخ</span><strong>${order.total_pages} ص · ${order.physical_sheets} ورقة · ${order.copies} نسخة</strong></div>
        </div>
        <div>
          <div class="invoice-row"><span>المبلغ الإجمالي</span><strong>${esc(window.YamanMain.formatIQD(order.total_amount))}</strong></div>
          <div class="invoice-row"><span>طريقة الدفع</span><strong>${esc(window.YamanMain.paymentMethodLabel(order.payment_method))}</strong></div>
          <div class="invoice-row"><span>حالة الدفع</span><strong>${esc(window.YamanMain.paymentStatusLabel(order.payment_status))}</strong></div>
          <div class="invoice-row"><span>تاريخ الطلب</span><strong>${esc(window.YamanMain.formatDateTime(order.created_at))}</strong></div>
        </div>
      </div>
      <h3 style="font-size:1rem;font-weight:800;margin-bottom:12px;">سجل حالات الطلب</h3>
      <div class="timeline">
        ${history
          .map(
            (h) => `
          <div class="timeline-item">
            <span class="timeline-dot"></span>
            <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
              <span class="badge badge-${esc(h.status)}">${esc(window.YamanMain.statusLabel(h.status))}</span>
              <span class="form-hint">${esc(window.YamanMain.formatDateTime(h.created_at))}</span>
            </div>
            ${h.note ? `<p class="form-hint" style="margin-top:4px;">${esc(h.note)}</p>` : ""}
          </div>
        `
          )
          .join("")}
      </div>
    `;
    resultBox.classList.remove("hidden");
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    lookup(orderInput.value.trim(), phoneInput.value.trim());
  });

  const qs = new URLSearchParams(window.location.search);
  if (qs.get("order") && qs.get("phone")) {
    orderInput.value = qs.get("order");
    phoneInput.value = qs.get("phone");
    lookup(orderInput.value, phoneInput.value);
  }
})();
