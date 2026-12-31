/**
 * الواجهة المشتركة والأدوات المساعدة — مكتب اليمان للموبايل
 */
window.YamanMain = (function () {
  const STATUS_LABELS = {
    new: "طلب جديد",
    pending_payment: "بانتظار الدفع",
    paid: "تم الدفع",
    in_progress: "قيد التنفيذ",
    ready: "جاهز للاستلام",
    delivered: "تم التسليم",
    cancelled: "ملغي",
  };

  const PAYMENT_METHOD_LABELS = {
    unselected: "لم تُحدد بعد",
    mastercard: "Mastercard",
    superqi: "SuperQi",
    cash_office: "نقداً داخل المكتب",
  };

  const PAYMENT_STATUS_LABELS = {
    unpaid: "غير مدفوع",
    pending: "بانتظار التأكيد",
    paid: "مدفوع",
    failed: "فشل الدفع",
  };

  const ICONS = {
    printer: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>`,
    palette: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>`,
    copy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
    book: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>`,
    image: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>`,
    layers: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>`,
  };

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatIQD(amount) {
    const safe = Number.isFinite(Number(amount)) ? Math.round(Number(amount)) : 0;
    return `${new Intl.NumberFormat("en-US").format(safe)} IQD`;
  }

  function formatFileSize(bytes) {
    if (!bytes || bytes < 0) return "0 B";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function formatDateTime(iso) {
    if (!iso) return "-";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return new Intl.DateTimeFormat("ar-IQ", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(d);
  }

  function toWaUrl(phone, text) {
    let digits = window.YamanDB.normalizePhone(phone || "07783550599");
    if (digits.startsWith("0")) digits = "964" + digits.slice(1);
    const base = `https://wa.me/${digits}`;
    return text ? `${base}?text=${encodeURIComponent(text)}` : base;
  }

  function statusLabel(s) {
    return STATUS_LABELS[s] || s;
  }

  function paymentMethodLabel(m) {
    return PAYMENT_METHOD_LABELS[m] || m;
  }

  function paymentStatusLabel(s) {
    return PAYMENT_STATUS_LABELS[s] || s;
  }

  function renderHeader(settings) {
    const header = document.getElementById("site-header");
    if (!header) return;
    const current = window.location.pathname.split("/").pop() || "index.html";
    const links = [
      { href: "index.html", label: "الرئيسية" },
      { href: "services.html", label: "الخدمات" },
      { href: "order.html", label: "طلب طباعة" },
      { href: "tracking.html", label: "تتبع طلبك" },
      { href: "contact.html", label: "التواصل" },
      { href: "admin.html", label: "الإدارة" },
    ];

    header.innerHTML = `
      <div class="container header-inner">
        <a href="index.html" class="brand-link">
          <img src="assets/logo/logo.svg" alt="${esc(settings.office_name)}" class="brand-logo" />
          <div class="brand-text">
            <span class="brand-title">${esc(settings.office_name)}</span>
            <span class="brand-sub">${esc(settings.office_name_en)}</span>
          </div>
        </a>
        <nav class="nav-desktop" aria-label="القائمة الرئيسية">
          ${links
            .map(
              (l) =>
                `<a href="${l.href}" class="nav-link${current === l.href ? " active" : ""}">${l.label}</a>`
            )
            .join("")}
        </nav>
        <div class="header-actions">
          <a href="order.html" class="btn btn-gold btn-sm header-cta-desktop">اطلب الآن</a>
          <button type="button" id="mobile-menu-toggle" class="mobile-menu-btn" aria-label="فتح القائمة">☰</button>
        </div>
      </div>
      <div id="mobile-drawer" class="mobile-drawer">
        ${links.map((l) => `<a href="${l.href}" class="nav-link">${l.label}</a>`).join("")}
        <a href="order.html" class="btn btn-gold mt-12">اطلب خدمتك الآن</a>
      </div>
    `;

    const toggle = document.getElementById("mobile-menu-toggle");
    const drawer = document.getElementById("mobile-drawer");
    if (toggle && drawer) {
      toggle.addEventListener("click", () => drawer.classList.toggle("open"));
    }
  }

  function renderFooter(settings) {
    const footer = document.getElementById("site-footer");
    if (!footer) return;
    footer.innerHTML = `
      <div class="container">
        <div class="footer-grid">
          <div>
            <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;">
              <img src="assets/logo/logo.svg" alt="${esc(settings.office_name)}" width="40" height="40" />
              <div>
                <div style="font-weight:800;color:#fff;">${esc(settings.office_name)}</div>
                <div style="font-size:0.68rem;color:#dfba62;direction:ltr;text-align:right;letter-spacing:0.1em;">${esc(settings.office_name_en)}</div>
              </div>
            </div>
            <p style="font-size:0.9rem;">خدماتكم الإلكترونية والمكتبية بين أيديكم — طباعة، استنساخ، ملازم، سحب صور.</p>
          </div>
          <div>
            <div class="footer-title">روابط الموقع</div>
            <div class="footer-links">
              <a href="index.html">الصفحة الرئيسية</a>
              <a href="services.html">الخدمات</a>
              <a href="order.html">طلب الطباعة والاستنساخ</a>
              <a href="tracking.html">تتبع طلبك</a>
              <a href="contact.html">التواصل</a>
              <a href="admin.html">لوحة تحكم المدير</a>
            </div>
          </div>
          <div>
            <div class="footer-title">بيانات المكتب</div>
            <div class="footer-links">
              <span>${esc(settings.address)}</span>
              <span>${esc(settings.hours)}</span>
              <span class="ltr">${esc(settings.phone)}${settings.phone2 ? " · " + esc(settings.phone2) : ""}</span>
              <a href="${esc(toWaUrl(settings.whatsapp, "السلام عليكم"))}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp btn-sm" style="align-self:flex-start;margin-top:6px;">واتساب مباشر</a>
            </div>
          </div>
        </div>
        <div class="footer-bottom">
          <span>© ${new Date().getFullYear()} ${esc(settings.office_name)} — جميع الحقوق محفوظة.</span>
          <span class="ltr">${esc(settings.office_name_en)}</span>
        </div>
      </div>
    `;
  }

  function applySettingsLinks(settings) {
    const waUrl = toWaUrl(settings.whatsapp, `السلام عليكم، أرغب بالاستفسار من ${settings.office_name}`);
    document.querySelectorAll("[data-wa-link]").forEach((el) => el.setAttribute("href", waUrl));
    document.querySelectorAll("[data-tel-link]").forEach((el) => el.setAttribute("href", `tel:${settings.phone}`));
    document.querySelectorAll("[data-maps-link]").forEach((el) => el.setAttribute("href", settings.maps_url || "#"));
    document.querySelectorAll("[data-office-address]").forEach((el) => (el.textContent = settings.address));
    document.querySelectorAll("[data-office-phone]").forEach((el) => (el.textContent = settings.phone));
    document.querySelectorAll("[data-office-phone2]").forEach((el) => (el.textContent = settings.phone2 || ""));
    document.querySelectorAll("[data-office-hours]").forEach((el) => (el.textContent = settings.hours));
  }

  function servicePriceText(svc, pricingMap) {
    if (svc.service_type === "booklet") return `${formatIQD(pricingMap.booklet_sheet ?? 50)} / ورقة`;
    if (svc.service_type === "bw") return `يبدأ من ${formatIQD(pricingMap.bw_sheet ?? 100)}`;
    if (svc.service_type === "color") return `يبدأ من ${formatIQD(pricingMap.color_sheet ?? 350)}`;
    if (svc.service_type === "copy") return `يبدأ من ${formatIQD(pricingMap.copy_sheet ?? 150)}`;
    if (svc.service_type === "photo") return `يبدأ من ${formatIQD(pricingMap.photo_print ?? 500)}`;
    return svc.price_prefix || "حسب الطلب";
  }

  async function renderServiceCards(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const [services, pricingMap] = await Promise.all([
      window.YamanDB.getServices(false),
      window.YamanDB.getPricingMap(),
    ]);
    const bookletEl = document.getElementById("hero-booklet-price");
    if (bookletEl) bookletEl.textContent = formatIQD(pricingMap.booklet_sheet ?? 50);

    container.innerHTML = services
      .map(
        (svc) => `
        <article class="service-card">
          <div class="service-icon">${ICONS[svc.icon_key] || ICONS.layers}</div>
          <h3 class="service-name">${esc(svc.name_ar)}</h3>
          <p class="service-desc">${esc(svc.description_ar)}</p>
          <div class="service-footer">
            <span class="price-tag">${esc(servicePriceText(svc, pricingMap))}</span>
            <a href="order.html?service=${encodeURIComponent(svc.id)}" class="btn btn-outline btn-sm">طلب الخدمة</a>
          </div>
        </article>
      `
      )
      .join("");
  }

  async function init() {
    if (!window.YamanDB) return;
    const settings = await window.YamanDB.getSettings();
    renderHeader(settings);
    renderFooter(settings);
    applySettingsLinks(settings);
    await Promise.all([
      renderServiceCards("home-services-grid"),
      renderServiceCards("services-page-grid"),
    ]);
  }

  document.addEventListener("DOMContentLoaded", init);

  return {
    STATUS_LABELS,
    PAYMENT_METHOD_LABELS,
    PAYMENT_STATUS_LABELS,
    esc,
    formatIQD,
    formatFileSize,
    formatDateTime,
    toWaUrl,
    statusLabel,
    paymentMethodLabel,
    paymentStatusLabel,
  };
})();
