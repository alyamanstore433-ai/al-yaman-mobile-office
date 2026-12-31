/**
 * نظام رفع الملفات ومعاينة الصور وقراءة صفحات PDF باستخدام PDF.js
 */
window.YamanUpload = (function () {
  const cfg = window.YAMAN_CONFIG || {};
  const ALLOWED_EXTS = cfg.ALLOWED_EXTENSIONS || [".pdf", ".jpg", ".jpeg", ".png"];
  const MAX_BYTES = (cfg.MAX_FILE_SIZE_MB || 25) * 1024 * 1024;
  const MAX_FILES = cfg.MAX_FILES || 10;

  // تهيئة Worker الخاص بـ PDF.js إذا تم تحميل المكتبة بنجاح
  if (window.pdfjsLib) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc =
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  }

  async function inspectFile(file) {
    const lower = file.name.toLowerCase();
    const okExt = ALLOWED_EXTS.some((ext) => lower.endsWith(ext));
    if (!okExt) {
      throw new Error(`نوع الملف غير مدعوم (${file.name}). الصيغ المسموحة: PDF, JPG, JPEG, PNG`);
    }
    if (file.size <= 0 || file.size > MAX_BYTES) {
      throw new Error(`حجم الملف (${file.name}) يتجاوز الحد المسموح (${cfg.MAX_FILE_SIZE_MB || 25} ميجابايت).`);
    }

    const isPdf = lower.endsWith(".pdf") || file.type === "application/pdf";
    let pages = 1;
    let previewUrl = "";
    let pdfThumbCanvas = null;
    let readFailed = false;

    if (isPdf) {
      if (window.pdfjsLib) {
        try {
          const buf = await file.arrayBuffer();
          const pdf = await window.pdfjsLib.getDocument({ data: buf }).promise;
          pages = Math.max(1, pdf.numPages);
          // إنشاء معاينة مصغرة للصفحة الأولى
          const page = await pdf.getPage(1);
          const viewport = page.getViewport({ scale: 0.25 });
          const canvas = document.createElement("canvas");
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
          pdfThumbCanvas = canvas;
        } catch {
          readFailed = true;
          pages = 0; // اطلب من الزبون إدخال العدد يدوياً
        }
      } else {
        readFailed = true;
        pages = 0;
      }
    } else {
      previewUrl = URL.createObjectURL(file);
      pages = 1;
    }

    return {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      file,
      isPdf,
      pages,
      previewUrl,
      pdfThumbCanvas,
      readFailed,
    };
  }

  return { inspectFile, MAX_FILES };
})();
