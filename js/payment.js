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

  panelEl.classList.remove("hidden");
  document.getElementById("pay-order-number").textContent = order.order_number;
  document.getElementById("pay-amount").textContent = window.YamanMain.formatIQD(order.total_amount);

  let selectedMethod = "mastercard";
  document.querySelectorAll("[data-method]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-method]").forEach((b) => b.classList.remove("selected"));
      btn.classList.add("selected");
      selectedMethod = btn.getAttribute("data-method");
    });
  });

  const msgBox = document.getElementById("payment-message");
  const showMsg = (html, type = "warn") => {
    msgBox.className = `alert alert-${type}`;
    msgBox.innerHTML = html;
    msgBox.classList.remove("hidden");
  };

  document.getElementById("pay-proceed-btn").addEventListener("click", async () => {
    const gatewayUrl = (window.YAMAN_CONFIG?.PAYMENT_API_URL || "").trim();
    await window.YamanDB.setOrderPendingPayment(order.order_number, phone, selectedMethod);

    if (!gatewayUrl) {
      showMsg(
        `<strong>بوابة الدفع الإلكتروني غير مفعّلة بعد:</strong> تم تسجيل اختيارك (<strong>${selectedMethod === "mastercard" ? "Mastercard" : "SuperQi"}</strong>) وحالة الطلب الآن <strong>«بانتظار الدفع»</strong> — لا يتم اعتبار الطلب مدفوعاً حتى يتم تأكيد الدفع من مزود الخدمة الرسمي. يمكنك الضغط على الزر أدناه لعرض رقم الطلب أو التواصل مع المكتب.`,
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
