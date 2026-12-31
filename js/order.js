/**
 * منطق صفحة إنشاء الطلب وحساب الفاتورة الفورية — مكتب اليمان للموبايل
 */
(async function () {
  const form = document.getElementById("order-form");
  if (!form) return;

  const serviceSelect = document.getElementById("service-select");
  const serviceNote = document.getElementById("service-note");
  const dropzone = document.getElementById("dropzone");
  const dropzoneIdle = document.getElementById("dropzone-idle");
  const dropzoneLoading = document.getElementById("dropzone-loading");
  const fileListEl = document.getElementById("file-list");
  const totalPagesSummary = document.getElementById("total-pages-summary");
  const copiesInput = document.getElementById("copies-input");
  const manualPagesInput = document.getElementById("manual-pages-input");
  const pageScopeSelect = document.getElementById("page-scope-select");
  const pageRangeGroup = document.getElementById("page-range-group");
  const pageRangeInput = document.getElementById("page-range-input");
  const pageRangeHint = document.getElementById("page-range-hint");
  const colorPagesInput = document.getElementById("color-pages-input");
  const photoSizeGroup = document.getElementById("photo-size-group");
  const photoSizeSelect = document.getElementById("photo-size-select");
  const paperSizeGroup = document.getElementById("paper-size-group");
  const printSidesGroup = document.getElementById("print-sides-group");
  const pageScopeGroup = document.getElementById("page-scope-group");
  const colorPagesGroup = document.getElementById("color-pages-group");
  const extraOptionsGroup = document.getElementById("extra-options-group");
  const collateCheck = document.getElementById("collate-check");
  const stapleCheck = document.getElementById("staple-check");
  const stapleLabel = document.getElementById("staple-label");
  const stapleText = document.getElementById("staple-text");
  const errorBox = document.getElementById("order-error");
  const submitBtn = document.getElementById("submit-order-btn");

  const services = await window.YamanDB.getServices(false);
  const pricingMap = await window.YamanDB.getPricingMap();

  const state = {
    files: [],
    paperSize: "A4",
    printSides: "single",
  };

  // تعبئة قائمة الخدمات
  serviceSelect.innerHTML = services
    .map(
      (s) =>
        `<option value="${s.id}" data-type="${window.YamanMain.esc(s.service_type)}">${window.YamanMain.esc(s.name_ar)}</option>`
    )
    .join("");

  // اختيار خدمة قادمة عبر الرابط (?service=...) أو افتراضياً "طباعة الملازم"
  const qs = new URLSearchParams(window.location.search);
  const requestedId = qs.get("service");
  const defaultSvc =
    services.find((s) => String(s.id) === String(requestedId)) ||
    services.find((s) => s.service_type === "booklet") ||
    services[0];
  if (defaultSvc) serviceSelect.value = String(defaultSvc.id);

  if (stapleText) {
    stapleText.textContent = `تدبيس الملازم (+${window.YamanMain.formatIQD(pricingMap.staple_fee ?? 500)} لكل نسخة)`;
  }

  function showError(msg) {
    errorBox.textContent = msg;
    errorBox.classList.remove("hidden");
    errorBox.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function clearError() {
    errorBox.textContent = "";
    errorBox.classList.add("hidden");
  }

  function getSelectedService() {
    return services.find((s) => String(s.id) === String(serviceSelect.value)) || services[0];
  }

  function syncDynamicOptions() {
    const svc = getSelectedService();
    if (!svc) return;
    serviceNote.textContent = svc.description_ar || "";

    const isPhoto = svc.service_type === "photo";
    const isColorOnly = svc.service_type === "color";
    paperSizeGroup.style.display = isPhoto ? "none" : "";
    printSidesGroup.style.display = isPhoto ? "none" : "";
    pageScopeGroup.style.display = isPhoto ? "none" : "";
    extraOptionsGroup.style.display = isPhoto ? "none" : "";
    colorPagesGroup.style.display = isPhoto || isColorOnly ? "none" : "";
    photoSizeGroup.style.display = isPhoto ? "" : "none";
    stapleLabel.style.display = svc.service_type === "booklet" || svc.service_type === "bw" || svc.service_type === "color" ? "" : "none";
    if (isPhoto) {
      state.paperSize = "A4";
      state.printSides = "single";
      stapleCheck.checked = false;
    }
    updateInvoice();
  }

  function getDetectedPages() {
    return state.files.reduce((sum, f) => sum + (Number(f.pages) || 0), 0);
  }

  function getBillablePages() {
    const detected = getDetectedPages();
    const manual = Math.max(0, Math.floor(Number(manualPagesInput.value) || 0));
    const basePages = detected > 0 ? detected : manual;

    if (pageScopeSelect.value === "range" && getSelectedService()?.service_type !== "photo") {
      const parsed = window.YamanPricing.parsePageRange(pageRangeInput.value, basePages);
      pageRangeHint.textContent = parsed.message;
      pageRangeHint.style.color = parsed.valid ? "var(--success-fg)" : "var(--danger-fg)";
      return parsed.valid ? parsed.count : basePages;
    }
    pageRangeHint.textContent = "";
    return basePages;
  }

  function updateInvoice() {
    const svc = getSelectedService();
    if (!svc) return;
    const detected = getDetectedPages();
    const manual = Math.max(0, Math.floor(Number(manualPagesInput.value) || 0));
    const pages = getBillablePages();

    totalPagesSummary.innerHTML =
      detected > 0
        ? `إجمالي الصفحات المقروءة تلقائياً من الملفات: <strong>${detected}</strong> صفحة`
        : manual > 0
        ? `عدد الصفحات المُدخل يدوياً: <strong>${manual}</strong> صفحة`
        : `إجمالي الصفحات المرفوعة: <strong>0</strong> صفحة`;

    const calc = window.YamanPricing.calculate(
      {
        serviceType: svc.service_type,
        paperSize: state.paperSize,
        printSides: state.printSides,
        copies: copiesInput.value,
        totalPages: pages,
        colorPages: colorPagesInput.value,
        staple: stapleCheck.checked,
      },
      pricingMap
    );

    document.getElementById("inv-service").textContent = svc.name_ar;
    document.getElementById("inv-files").textContent = `${state.files.length}`;
    document.getElementById("inv-pages").textContent = `${calc.totalPages} صفحة`;
    document.getElementById("inv-sheets").textContent = `${calc.totalPhysicalSheets} ورقة`;
    document.getElementById("inv-copies").textContent = `${calc.copies}`;
    document.getElementById("inv-unit-price").textContent = window.YamanMain.formatIQD(calc.unitPrice);
    document.getElementById("inv-print-cost").textContent = window.YamanMain.formatIQD(calc.printCost);
    document.getElementById("inv-extra-fee").textContent = window.YamanMain.formatIQD(calc.extraFee);
    document.getElementById("inv-total").textContent = window.YamanMain.formatIQD(calc.totalAmount);
    return calc;
  }

  function renderFileList() {
    fileListEl.innerHTML = "";
    for (const item of state.files) {
      const row = document.createElement("div");
      row.className = "file-item";

      const left = document.createElement("div");
      left.className = "file-left";

      const thumb = document.createElement("div");
      thumb.className = "file-thumb";
      if (item.pdfThumbCanvas) {
        thumb.appendChild(item.pdfThumbCanvas);
      } else if (item.previewUrl) {
        const img = document.createElement("img");
        img.src = item.previewUrl;
        img.alt = item.file.name;
        img.style.width = "100%";
        img.style.height = "100%";
        img.style.objectFit = "cover";
        thumb.appendChild(img);
      } else {
        thumb.textContent = "PDF";
      }

      const info = document.createElement("div");
      info.style.minWidth = "0";
      const pageMsg = item.readFailed
        ? `<strong style="color:var(--warn-fg);">تعذر قراءة الصفحات — أدخل العدد يدوياً</strong>`
        : `الصفحات: <strong>${item.pages}</strong>`;
      info.innerHTML = `
        <div class="file-name">${window.YamanMain.esc(item.file.name)}</div>
        <div class="file-meta">الحجم: ${window.YamanMain.formatFileSize(item.file.size)} · ${pageMsg}</div>
      `;

      left.appendChild(thumb);
      left.appendChild(info);

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn btn-danger btn-sm";
      delBtn.textContent = "حذف";
      delBtn.addEventListener("click", () => {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
        state.files = state.files.filter((f) => f.id !== item.id);
        renderFileList();
        updateInvoice();
      });

      row.appendChild(left);
      row.appendChild(delBtn);
      fileListEl.appendChild(row);
    }
  }

  async function handleIncomingFiles(fileList) {
    clearError();
    const arr = Array.from(fileList || []);
    if (arr.length === 0) return;
    if (state.files.length + arr.length > window.YamanUpload.MAX_FILES) {
      showError(`الحد الأقصى المسموح هو ${window.YamanUpload.MAX_FILES} ملفات في الطلب الواحد.`);
      return;
    }

    dropzoneIdle.classList.add("hidden");
    dropzoneLoading.classList.remove("hidden");

    for (const file of arr) {
      try {
        const inspected = await window.YamanUpload.inspectFile(file);
        state.files.push(inspected);
      } catch (err) {
        showError(err.message || "تعذر قراءة الملف المحدد.");
      }
    }

    dropzoneIdle.classList.remove("hidden");
    dropzoneLoading.classList.add("hidden");
    renderFileList();
    updateInvoice();
  }

  // ربط جميع أزرار اختيار الملفات والسحب والإفلات
  ["files-input", "pdf-only-input", "images-only-input"].forEach((id) => {
    const input = document.getElementById(id);
    if (!input) return;
    input.addEventListener("change", (e) => {
      handleIncomingFiles(e.target.files);
      e.target.value = "";
    });
  });

  dropzone.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropzone.classList.add("dragging");
  });
  dropzone.addEventListener("dragleave", () => dropzone.classList.remove("dragging"));
  dropzone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropzone.classList.remove("dragging");
    if (e.dataTransfer?.files?.length) handleIncomingFiles(e.dataTransfer.files);
  });

  // أزرار حجم الورق والوجهين
  document.querySelectorAll("[data-paper]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-paper]").forEach((b) => b.classList.remove("selected"));
      btn.classList.add("selected");
      state.paperSize = btn.getAttribute("data-paper");
      updateInvoice();
    });
  });

  document.querySelectorAll("[data-sides]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-sides]").forEach((b) => b.classList.remove("selected"));
      btn.classList.add("selected");
      state.printSides = btn.getAttribute("data-sides");
      updateInvoice();
    });
  });

  pageScopeSelect.addEventListener("change", () => {
    pageRangeGroup.classList.toggle("hidden", pageScopeSelect.value !== "range");
    updateInvoice();
  });

  [serviceSelect, copiesInput, manualPagesInput, pageRangeInput, colorPagesInput, collateCheck, stapleCheck].forEach((el) => {
    if (el) el.addEventListener("input", () => (el === serviceSelect ? syncDynamicOptions() : updateInvoice()));
    if (el) el.addEventListener("change", () => (el === serviceSelect ? syncDynamicOptions() : updateInvoice()));
  });

  // إرسال الطلب
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearError();

    const svc = getSelectedService();
    const customerName = document.getElementById("customer-name").value.trim();
    const customerPhoneRaw = document.getElementById("customer-phone").value.trim();
    const customerPhone = window.YamanDB.normalizePhone(customerPhoneRaw);
    const customerNotes = document.getElementById("customer-notes").value.trim();

    if (customerName.length < 2) {
      return showError("يرجى إدخال الاسم الكامل بشكل صحيح.");
    }
    if (customerPhone.length < 10 || customerPhone.length > 15) {
      return showError("يرجى إدخال رقم هاتف عراقي صحيح (10 أرقام على الأقل).");
    }

    const pages = getBillablePages();
    if (svc.service_type !== "other" && state.files.length === 0 && pages <= 0) {
      return showError("يرجى رفع ملف واحد على الأقل (PDF أو صورة) أو إدخال عدد الصفحات يدوياً.");
    }
    if (svc.service_type !== "other" && pages <= 0) {
      return showError("تعذر تحديد عدد الصفحات تلقائياً — يرجى إدخال عدد الصفحات يدوياً.");
    }

    const calc = updateInvoice();
    submitBtn.disabled = true;
    submitBtn.textContent = "جارٍ حفظ الطلب ورفع الملفات...";

    try {
      const order = await window.YamanDB.createOrder(
        {
          customer_name: customerName,
          customer_phone: customerPhone,
          service_id: svc.id,
          service_name: svc.name_ar,
          service_type: svc.service_type,
          paper_size: svc.service_type === "photo" ? "photo" : state.paperSize,
          print_sides: state.printSides,
          copies: calc.copies,
          page_scope: pageScopeSelect.value,
          page_range: pageScopeSelect.value === "range" ? pageRangeInput.value.trim() : "",
          total_pages: calc.totalPages,
          color_pages: calc.colorPages,
          physical_sheets: calc.totalPhysicalSheets,
          collate: collateCheck.checked,
          staple: stapleCheck.checked,
          photo_size: svc.service_type === "photo" ? photoSizeSelect.value : "",
          unit_price_snapshot: calc.unitPrice,
          print_cost: calc.printCost,
          extra_fee: calc.extraFee,
          total_amount: calc.totalAmount,
          customer_notes: customerNotes,
        },
        state.files
      );

      window.location.href = `payment.html?order=${encodeURIComponent(order.order_number)}&phone=${encodeURIComponent(customerPhone)}`;
    } catch (err) {
      showError(err.message || "حدث خطأ أثناء إرسال الطلب، يرجى المحاولة مجدداً.");
      submitBtn.disabled = false;
      submitBtn.textContent = "إرسال الطلب والمتابعة للدفع";
    }
  });

  syncDynamicOptions();
})();
