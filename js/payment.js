/**
 * صفحة إتمام الدفع الإلكتروني (Mastercard / SuperQi)
 * مهم جداً: لا ينفذ الموقع أي دفع وهمي، ولا يعتبر الطلب مدفوعاً بمجرد ضغط الزر،
 * ولا يطلب أو يخزن أرقام البطاقات أو رمز CVV إطلاقاً.
 */
(async function () {
  const params = new URLSearchParams(window.location.search);
  const orderNumber = params.get("order") || "";
  const phone = params.get("phone") || "";

  const missingEl = document.getElementById("payment-missing");
  const panelEl = document.getElementById("payment-panel");
  if (!orderNumber || !phone) {
    missingEl.classList.remove("hidden");
    return;
  }

  const order = await window.YamanDB.trackOrder(orderNumber, phone);
  if (!order) {
    missingEl.classList.remove("hidden");
    return;
  }

  const settings = await window.YamanDB.getSettings();
  const formattedAmount = window.YamanMain.formatIQD(order.total_amount);

  panelEl.classList.remove("hidden");
  document.getElementById("pay-order-number").textContent = order.order_number;
  document.getElementById("pay-amount").textContent = formattedAmount;

  // إذا كان الدفع مؤكداً فعلياً من الإدارة أو البوابة الرسمية:
  if (order.payment_status === "paid" || order.status === "paid") {
    panelEl.innerHTML = `
      <div class="text-center" style="padding:12px 0;">
        <div style="width:72px;height:72px;border-radius:50%;background:var(--success-bg);color:var(--success-fg);display:flex;align-items:center;justify-content:center;font-size:2.2rem;margin:0 auto 14px;">✓</div>
        <h2 style="font-size:1.6rem;font-weight:800;color:var(--success-fg);margin-bottom:8px;">تم دفع مبلغك بنجاح</h2>
        <p class="form-hint" style="font-size:0.96rem;margin-bottom:18px;">تم تأكيد استلام المبلغ <strong>${window.YamanMain.esc(formattedAmount)}</strong> للطلب رقم <strong class="ltr">${window.YamanMain.esc(order.order_number)}</strong>.</p>
        <div class="invoice-row" style="text-align:right;"><span>رقم الطلب</span><strong class="ltr">${window.YamanMain.esc(order.order_number)}</strong></div>
        <div class="invoice-row" style="text-align:right;"><span>المبلغ المدفوع</span><strong>${window.YamanMain.esc(formattedAmount)}</strong></div>
        <div class="invoice-row" style="text-align:right;"><span>وسيلة الدفع</span><strong>${window.YamanMain.esc(window.YamanMain.paymentMethodLabel(order.payment_method))}</strong></div>
        <div class="invoice-row" style="text-align:right;"><span>حالة الطلب</span><span class="badge badge-${window.YamanMain.esc(order.status)}">${window.YamanMain.esc(window.YamanMain.statusLabel(order.status))}</span></div>
        <div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin-top:20px;">
          <a href="tracking.html?order=${encodeURIComponent(order.order_number)}&phone=${encodeURIComponent(phone)}" class="btn btn-primary">تتبع حالة طلبك</a>
          <a href="index.html" class="btn btn-outline">العودة للرئيسية</a>
        </div>
      </div>
    `;
    return;
  }

  const amountCopyEl = document.getElementById("superqi-amount-copy");
  if (amountCopyEl) amountCopyEl.textContent = formattedAmount;

  const waReceiptEl = document.getElementById("superqi-wa-receipt");
  if (waReceiptEl) {
    const waText = `السلام عليكم، حوّلت المبلغ عبر SuperQi (سوبر كي)\nرقم الطلب: ${order.order_number}\nرقم الهاتف: ${phone}\nالمبلغ: ${formattedAmount}\n(سأرفق صورة إيصال التحويل للتأكيد)`;
    waReceiptEl.href = window.YamanMain.toWaUrl(settings.whatsapp, waText);
  }

  const qrPanel = document.getElementById("superqi-qr-panel");
  const proceedBtn = document.getElementById("pay-proceed-btn");
  const msgBox = document.getElementById("payment-message");

  const showMsg = (html, type = "warn") => {
    msgBox.className = `alert alert-${type}`;
    msgBox.innerHTML = html;
    msgBox.classList.remove("hidden");
  };

  let selectedMethod = "superqi";
  function syncMethodUI() {
    msgBox.classList.add("hidden");
    const isSuperQi = selectedMethod === "superqi";
    if (qrPanel) qrPanel.classList.toggle("hidden", !isSuperQi);
    proceedBtn.textContent = isSuperQi
      ? "تم التحويل عبر SuperQi — تسجيل الطلب بانتظار التأكيد"
      : "المتابعة إلى بوابة الدفع الرسمية";
  }

  document.querySelectorAll("[data-method]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-method]").forEach((b) => b.classList.remove("selected"));
      btn.classList.add("selected");
      selectedMethod = btn.getAttribute("data-method");
      syncMethodUI();
    });
  });

  syncMethodUI();

  proceedBtn.addEventListener("click", async () => {
    const gatewayUrl = (window.YAMAN_CONFIG?.PAYMENT_API_URL || "").trim();
    await window.YamanDB.setOrderPendingPayment(order.order_number, phone, selectedMethod);

    if (selectedMethod === "superqi" && !gatewayUrl) {
      showMsg(
        `<strong>تم تسجيل طلبك بانتظار التأكيد:</strong> حالة الطلب الآن <strong>«بانتظار الدفع»</strong>. يرجى إرسال صورة إيصال التحويل عبر زر <strong>واتساب</strong> أعلاه حتى يتحقق المكتب من المبلغ ويؤكد الطلب.`,
        "success"
      );
      return;
    }

    if (!gatewayUrl) {
      showMsg(
        `<strong>بوابة الدفع الإلكتروني غير مفعّلة بعد:</strong> تم تسجيل اختيارك (<strong>${selectedMethod === "mastercard" ? "Mastercard" : "SuperQi"}</strong>) وحالة الطلب الآن <strong>«بانتظار الدفع»</strong> — لا يتم اعتبار الطلب مدفوعاً حتى يتم تأكيد الدفع من مزود الخدمة الرسمي.`,
        "warn"
      );
      return;
    }

    // عند تزويد رابط بوابة الدفع الرسمية على الخادم:
    try {
      const res = await fetch(gatewayUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order_number: order.order_number,
          amount_iqd: order.total_amount,
          method: selectedMethod,
          return_url: `${window.location.origin}/success.html?order=${encodeURIComponent(order.order_number)}&phone=${encodeURIComponent(phone)}`,
        }),
      });
      const data = await res.json();
      if (res.ok && data.checkout_url) {
        window.location.href = data.checkout_url;
      } else {
        showMsg(data.error || "تعذر الاتصال ببوابة الدفع الرسمية حالياً.", "error");
      }
    } catch {
      showMsg("حدث خطأ أثناء الاتصال ببوابة الدفع الرسمية.", "error");
    }
  });

  document.getElementById("pay-skip-btn").addEventListener("click", async () => {
    await window.YamanDB.setOrderPendingPayment(order.order_number, phone, selectedMethod);
    window.location.href = `success.html?order=${encodeURIComponent(order.order_number)}&phone=${encodeURIComponent(phone)}`;
  });
})();
