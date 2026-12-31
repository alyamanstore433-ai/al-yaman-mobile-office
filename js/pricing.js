/**
 * محرك حساب الأسعار التلقائي — مكتب اليمان للموبايل (IQD)
 * يراعي الفرق الدقيق بين عدد الصفحات وعدد الأوراق الفعلية عند الطباعة على الوجهين.
 */
window.YamanPricing = (function () {
  /**
   * تحليل نطاق الصفحات مثل "1-5, 8, 12-14"
   */
  function parsePageRange(rangeStr, maxPages) {
    if (!rangeStr || !rangeStr.trim()) {
      return { valid: false, count: 0, message: "يرجى كتابة نطاق الصفحات مثل: 1-10, 15" };
    }
    const cleaned = rangeStr.replace(/\s+/g, "");
    const parts = cleaned.split(",").filter(Boolean);
    const set = new Set();
    for (const part of parts) {
      if (/^\d+$/.test(part)) {
        const n = Number(part);
        if (n < 1 || (maxPages > 0 && n > maxPages)) {
          return { valid: false, count: 0, message: `الصفحة ${n} خارج النطاق المتاح (1 - ${maxPages})` };
        }
        set.add(n);
      } else if (/^\d+-\d+$/.test(part)) {
        const [a, b] = part.split("-").map(Number);
        if (a < 1 || b < a || (maxPages > 0 && b > maxPages)) {
          return { valid: false, count: 0, message: `النطاق ${part} غير صحيح` };
        }
        for (let i = a; i <= b; i++) set.add(i);
      } else {
        return { valid: false, count: 0, message: `صيغة غير مفهومة: ${part}` };
      }
    }
    return { valid: set.size > 0, count: set.size, message: `تم اختيار ${set.size} صفحة` };
  }

  /**
   * يحسب تكلفة الطلب الكاملة ديناميكياً من جدول الأسعار في قاعدة البيانات
   */
  function calculate(opts, pricingMap) {
    const p = pricingMap || {};
    const serviceType = opts.serviceType || "booklet";
    const paperSize = opts.paperSize || "A4";
    const printSides = opts.printSides === "double" ? "double" : "single";
    const copies = Math.max(1, Math.min(1000, Math.floor(Number(opts.copies) || 1)));
    const totalPages = Math.max(0, Math.floor(Number(opts.totalPages) || 0));
    const colorPagesRequested = Math.max(0, Math.floor(Number(opts.colorPages) || 0));
    const colorPages = Math.min(totalPages, serviceType === "color" ? totalPages : colorPagesRequested);
    const bwPages = Math.max(0, totalPages - colorPages);

    const a3Surcharge = paperSize === "A3" ? Number(p.paper_a3_surcharge || 0) : Number(p.paper_a4_surcharge || 0);
    const staplePerCopy = opts.staple && serviceType !== "photo" ? Number(p.staple_fee || 0) : 0;
    const extraServiceFee = Number(p.extra_service_fee || 0);

    // عدد الأوراق الفعلية للنسخة الواحدة (لا تحسب صفحتين كورقتين عند الوجهين!)
    const isPhoto = serviceType === "photo";
    const sheetsPerCopy = isPhoto
      ? totalPages
      : printSides === "double"
      ? Math.ceil(totalPages / 2)
      : totalPages;

    const totalPhysicalSheets = sheetsPerCopy * copies;

    // تحديد سعر الوحدة الأساسي حسب نوع الخدمة
    let baseUnitPrice = Number(p.booklet_sheet ?? 50);
    if (serviceType === "bw") baseUnitPrice = Number(p.bw_sheet ?? 100);
    else if (serviceType === "color") baseUnitPrice = Number(p.color_sheet ?? 350);
    else if (serviceType === "copy") baseUnitPrice = Number(p.copy_sheet ?? 150);
    else if (serviceType === "booklet") baseUnitPrice = Number(p.booklet_sheet ?? 50);
    else if (serviceType === "photo") baseUnitPrice = Number(p.photo_print ?? 500);
    else if (serviceType === "other") baseUnitPrice = Number(p.bw_sheet ?? 100);

    const colorUnitPrice = Number(p.color_sheet ?? 350);
    const effectiveUnitPrice = baseUnitPrice + (isPhoto ? 0 : a3Surcharge);

    // حساب الأوراق الملونة والأبيض وأسود عند وجود طباعة مختلطة
    let printCost = 0;
    if (isPhoto) {
      printCost = totalPages * baseUnitPrice * copies;
    } else if (serviceType === "color") {
      printCost = sheetsPerCopy * (colorUnitPrice + a3Surcharge) * copies;
    } else if (colorPages > 0) {
      const colorSheetsPerCopy = printSides === "double" ? Math.ceil(colorPages / 2) : colorPages;
      const bwSheetsPerCopy = Math.max(0, sheetsPerCopy - colorSheetsPerCopy);
      const oneCopyCost =
        bwSheetsPerCopy * effectiveUnitPrice +
        colorSheetsPerCopy * (colorUnitPrice + a3Surcharge);
      printCost = oneCopyCost * copies;
    } else {
      printCost = sheetsPerCopy * effectiveUnitPrice * copies;
    }

    const extraFee = staplePerCopy * copies + extraServiceFee;
    const totalAmount = Math.round(printCost + extraFee);

    return {
      totalPages,
      bwPages,
      colorPages,
      sheetsPerCopy,
      totalPhysicalSheets,
      copies,
      unitPrice: Math.round(effectiveUnitPrice),
      printCost: Math.round(printCost),
      extraFee: Math.round(extraFee),
      totalAmount,
    };
  }

  return { parsePageRange, calculate };
})();
