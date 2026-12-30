"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { PDFDocument } from "pdf-lib";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Loader2,
  MessageCircle,
  Search,
  Send,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { calculateOrderPrice } from "@/lib/pricing";
import {
  formatFileSize,
  formatIQD,
  PRICING_BASIS_LABELS,
  PRINT_COLOR_LABELS,
  PRINT_SIDES_LABELS,
  toWhatsAppUrl,
} from "@/lib/format";
import type {
  OfficeSettings,
  PrintColor,
  PrintSides,
  ServiceWithPrice,
} from "@/lib/types";

interface SelectedFileItem {
  id: string;
  file: File;
  pageCount: number;
  isPdf: boolean;
  error?: string;
}

interface CreatedOrderResult {
  order_number: string;
  service_name: string;
  pages_count: number;
  physical_sheets: number;
  billable_units: number;
  pricing_basis: "per_sheet" | "per_page";
  copies: number;
  unit_price: number;
  subtotal: number;
  extra_fee: number;
  total_price: number;
  is_quote_required: boolean;
  files_count: number;
}

const ALLOWED_EXTS = [".pdf", ".jpg", ".jpeg", ".png"];
const MAX_SIZE_BYTES = 25 * 1024 * 1024;
const MAX_FILES = 10;

export function OrderFormClient({
  services,
  settings,
  initialServiceId,
}: {
  services: ServiceWithPrice[];
  settings: OfficeSettings;
  initialServiceId?: number;
}) {
  const printableServices = useMemo(
    () => services.filter((s) => s.category !== "sim"),
    [services]
  );

  const defaultService =
    printableServices.find((s) => s.id === initialServiceId) ||
    printableServices.find((s) => s.slug === "booklets") ||
    printableServices[0];

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [serviceId, setServiceId] = useState<number>(defaultService?.id || 0);
  const [printType, setPrintType] = useState("عادي (A4)");
  const [printColor, setPrintColor] = useState<PrintColor>("bw");
  const [printSides, setPrintSides] = useState<PrintSides>("single");
  const [copies, setCopies] = useState<number>(1);
  const [manualPages, setManualPages] = useState<number>(0);
  const [customerNotes, setCustomerNotes] = useState("");
  const [files, setFiles] = useState<SelectedFileItem[]>([]);
  const [dragging, setDragging] = useState(false);
  const [readingFiles, setReadingFiles] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [createdOrder, setCreatedOrder] = useState<CreatedOrderResult | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedService = useMemo(
    () => printableServices.find((s) => s.id === serviceId) || null,
    [printableServices, serviceId]
  );

  const detectedPages = useMemo(
    () => files.reduce((sum, f) => sum + f.pageCount, 0),
    [files]
  );

  const effectivePages = files.length > 0 ? detectedPages : manualPages;

  const breakdown = useMemo(() => {
    if (!selectedService || selectedService.category !== "print") {
      return calculateOrderPrice({
        priceRule: null,
        filePages: 0,
        copies: 1,
        printColor,
        printSides,
      });
    }
    return calculateOrderPrice({
      priceRule: selectedService.price,
      filePages: effectivePages,
      copies,
      printColor,
      printSides,
    });
  }, [selectedService, effectivePages, copies, printColor, printSides]);

  const handleFilesSelected = async (incoming: FileList | File[]) => {
    setError("");
    const arr = Array.from(incoming);
    if (files.length + arr.length > MAX_FILES) {
      setError(`يمكنك رفع حتى ${MAX_FILES} ملفات كحد أقصى في الطلب الواحد.`);
      return;
    }

    setReadingFiles(true);
    const added: SelectedFileItem[] = [];

    for (const file of arr) {
      const lower = file.name.toLowerCase();
      const hasValidExt = ALLOWED_EXTS.some((ext) => lower.endsWith(ext));
      if (!hasValidExt) {
        setError(`صيغة الملف (${file.name}) غير مدعومة. الصيغ المسموحة: PDF, JPG, JPEG, PNG`);
        continue;
      }
      if (file.size <= 0 || file.size > MAX_SIZE_BYTES) {
        setError(`حجم الملف (${file.name}) غير صالح أو يتجاوز 25 ميجابايت.`);
        continue;
      }

      const isPdf = lower.endsWith(".pdf");
      let pageCount = 1;
      let fileError: string | undefined;

      if (isPdf) {
        try {
          const bytes = await file.arrayBuffer();
          const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
          pageCount = Math.max(1, pdfDoc.getPageCount());
        } catch {
          fileError = "تعذر قراءة عدد الصفحات تلقائياً — سيتم التحقق في الخادم";
          pageCount = 1;
        }
      }

      added.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file,
        pageCount,
        isPdf,
        error: fileError,
      });
    }

    setFiles((prev) => [...prev, ...added]);
    setReadingFiles(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removeFile = (id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (customerName.trim().length < 2) {
      setError("يرجى إدخال اسم الزبون.");
      return;
    }
    if (customerPhone.trim().length < 10) {
      setError("يرجى إدخال رقم هاتف صحيح.");
      return;
    }
    if (!selectedService) {
      setError("يرجى اختيار الخدمة المطلوبة.");
      return;
    }
    if (selectedService.category === "print" && files.length === 0 && manualPages <= 0) {
      setError("يرجى رفع ملف واحد على الأقل (PDF أو صورة) أو إدخال عدد الصفحات.");
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("customer_name", customerName.trim());
      fd.append("customer_phone", customerPhone.trim());
      fd.append("service_id", String(selectedService.id));
      fd.append("print_type", printType);
      fd.append("print_color", printColor);
      fd.append("print_sides", printSides);
      fd.append("copies", String(copies));
      fd.append("manual_pages", String(manualPages));
      fd.append("customer_notes", customerNotes.trim());
      for (const item of files) {
        fd.append("files", item.file);
      }

      const res = await fetch("/api/orders", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "تعذر إرسال الطلب. يرجى التحقق من البيانات.");
        return;
      }

      setCreatedOrder(data.order);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setError("حدث خطأ في الاتصال بالخادم. يرجى المحاولة مرة أخرى.");
    } finally {
      setSubmitting(false);
    }
  };

  if (createdOrder) {
    const waText = `مرحباً، أرسلت طلباً جديداً في ${settings.office_name}\nرقم الطلب: ${createdOrder.order_number}\nالخدمة: ${createdOrder.service_name}\nالسعر التقديري: ${createdOrder.total_price > 0 ? formatIQD(createdOrder.total_price) : "يُحدد داخل المكتب"}`;

    return (
      <div className="card" style={{ maxWidth: 680, margin: "0 auto", textAlign: "center" }}>
        <div
          style={{
            width: 64,
            height: 64,
            borderRadius: "50%",
            background: "var(--success-bg)",
            color: "var(--success-fg)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            margin: "0 auto 16px",
          }}
        >
          <CheckCircle2 size={34} />
        </div>
        <h2 style={{ fontSize: "1.5rem", fontWeight: 800, marginBottom: 8 }}>
          تم استلام طلبك بنجاح
        </h2>
        <p style={{ color: "var(--text-secondary)", marginBottom: 20 }}>
          يرجى الاحتفاظ برقم الطلب لمتابعة حالته مع رقم هاتفك. الدفع يتم نقداً داخل المكتب.
        </p>

        <div
          style={{
            background: "var(--navy-900)",
            color: "#fff",
            borderRadius: 12,
            padding: "18px 20px",
            marginBottom: 20,
          }}
        >
          <div style={{ fontSize: "0.85rem", color: "#bfd0e6" }}>رقم الطلب الفريد</div>
          <div
            style={{
              fontSize: "1.75rem",
              fontWeight: 800,
              color: "#dfba62",
              letterSpacing: "0.06em",
              direction: "ltr",
            }}
            id="created-order-number"
          >
            {createdOrder.order_number}
          </div>
        </div>

        <div style={{ textAlign: "right", marginBottom: 22 }}>
          <div className="summary-row">
            <span>الخدمة</span>
            <strong>{createdOrder.service_name}</strong>
          </div>
          <div className="summary-row">
            <span>عدد الملفات المرفوعة</span>
            <strong>{createdOrder.files_count} ملف</strong>
          </div>
          {createdOrder.pages_count > 0 && (
            <>
              <div className="summary-row">
                <span>عدد صفحات الملف (للملف الواحد)</span>
                <strong>{createdOrder.pages_count} صفحة</strong>
              </div>
              <div className="summary-row">
                <span>إجمالي الأوراق الفعلية ({createdOrder.copies} نسخة)</span>
                <strong>{createdOrder.physical_sheets} ورقة</strong>
              </div>
            </>
          )}
          <div className="summary-row">
            <span>الإجمالي النهائي</span>
            <strong style={{ color: "var(--gold-600)", fontSize: "1.05rem" }}>
              {createdOrder.is_quote_required
                ? "يُحدد داخل المكتب"
                : formatIQD(createdOrder.total_price)}
            </strong>
          </div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "center" }}>
          <Link
            href={`/track?order=${encodeURIComponent(createdOrder.order_number)}&phone=${encodeURIComponent(customerPhone)}`}
            className="btn btn-primary"
          >
            <Search size={17} />
            متابعة حالة الطلب
          </Link>
          <a
            href={toWhatsAppUrl(settings.whatsapp_number, waText)}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-whatsapp"
          >
            <MessageCircle size={17} />
            مشاركة عبر واتساب
          </a>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => {
              setCreatedOrder(null);
              setFiles([]);
              setManualPages(0);
              setCustomerNotes("");
            }}
          >
            إرسال طلب آخر
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="order-layout">
      {/* Main Form */}
      <div className="card">
        <h2 className="card-title">بيانات الطلب والملفات</h2>

        {error && (
          <div className="alert alert-error" role="alert">
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{error}</span>
          </div>
        )}

        <div className="form-grid">
          <div className="form-group">
            <label htmlFor="customer_name" className="form-label">
              اسم الزبون *
            </label>
            <input
              id="customer_name"
              type="text"
              className="input"
              placeholder="الاسم الكامل"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="customer_phone" className="form-label">
              رقم الهاتف *
            </label>
            <input
              id="customer_phone"
              type="tel"
              className="input"
              placeholder="0770XXXXXXX"
              dir="ltr"
              style={{ textAlign: "right" }}
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              required
            />
          </div>

          <div className="form-group full">
            <label htmlFor="service_id" className="form-label">
              نوع الخدمة *
            </label>
            <select
              id="service_id"
              className="select"
              value={serviceId}
              onChange={(e) => setServiceId(Number(e.target.value))}
            >
              {printableServices.map((svc) => (
                <option key={svc.id} value={svc.id}>
                  {svc.name_ar}
                  {svc.price && svc.price.unit_price_bw > 0
                    ? ` — ${formatIQD(svc.price.unit_price_bw)} (${PRICING_BASIS_LABELS[svc.price.pricing_basis]})`
                    : " — يُحدد السعر داخل المكتب"}
                </option>
              ))}
            </select>
            {selectedService?.price?.notes_ar && (
              <span className="form-hint">{selectedService.price.notes_ar}</span>
            )}
          </div>

          {selectedService?.category === "print" && (
            <>
              <div className="form-group">
                <label htmlFor="print_type" className="form-label">
                  نوع الطباعة / الورق
                </label>
                <select
                  id="print_type"
                  className="select"
                  value={printType}
                  onChange={(e) => setPrintType(e.target.value)}
                >
                  <option value="عادي (A4)">عادي (A4)</option>
                  <option value="ورق سميك / مقوى">ورق سميك / مقوى</option>
                  <option value="ورق فوتوغرافي للصور">ورق فوتوغرافي للصور</option>
                  <option value="ملازم مع تغليف سبايرول">ملازم مع تغليف سبايرول</option>
                  <option value="ملازم كبس وتدبيس">ملازم كبس وتدبيس</option>
                  <option value="مستمسكات رسمية">مستمسكات رسمية</option>
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="copies" className="form-label">
                  عدد النسخ *
                </label>
                <input
                  id="copies"
                  type="number"
                  min={1}
                  max={1000}
                  className="input"
                  value={copies}
                  onChange={(e) =>
                    setCopies(Math.max(1, Math.min(1000, Number(e.target.value) || 1)))
                  }
                />
              </div>

              <div className="form-group">
                <span className="form-label">لون الطباعة</span>
                <div className="radio-group">
                  {(["bw", "color"] as PrintColor[]).map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={`radio-option${printColor === c ? " selected" : ""}`}
                      onClick={() => setPrintColor(c)}
                    >
                      <span>{PRINT_COLOR_LABELS[c]}</span>
                      <span style={{ fontSize: "0.78rem", color: "var(--gold-600)" }}>
                        {selectedService.price
                          ? formatIQD(
                              c === "color"
                                ? selectedService.price.unit_price_color
                                : selectedService.price.unit_price_bw
                            )
                          : "-"}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-group">
                <span className="form-label">وجه واحد أو وجهين</span>
                <div className="radio-group">
                  {(["single", "double"] as PrintSides[]).map((s) => (
                    <button
                      key={s}
                      type="button"
                      className={`radio-option${printSides === s ? " selected" : ""}`}
                      onClick={() => setPrintSides(s)}
                    >
                      <span>{PRINT_SIDES_LABELS[s]}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* File Upload Zone */}
              <div className="form-group full">
                <span className="form-label">
                  رفع الملفات (PDF, JPG, JPEG, PNG — حتى {MAX_FILES} ملفات، 25 م.ب لكل ملف)
                </span>
                <label
                  htmlFor="order-files-input"
                  className={`dropzone${dragging ? " dragging" : ""}`}
                  style={{ display: "block", position: "relative" }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    if (e.dataTransfer.files?.length) {
                      handleFilesSelected(e.dataTransfer.files);
                    }
                  }}
                >
                  <input
                    id="order-files-input"
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                    multiple
                    style={{
                      position: "absolute",
                      width: 1,
                      height: 1,
                      padding: 0,
                      margin: -1,
                      overflow: "hidden",
                      clip: "rect(0, 0, 0, 0)",
                      whiteSpace: "nowrap",
                      border: 0,
                    }}
                    onChange={(e) => {
                      if (e.target.files?.length) handleFilesSelected(e.target.files);
                    }}
                  />
                  {readingFiles ? (
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
                      <Loader2 size={28} style={{ color: "var(--gold-500)" }} />
                      <strong>جارٍ قراءة عدد صفحات الملفات...</strong>
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
                      <UploadCloud size={32} style={{ color: "var(--gold-500)" }} />
                      <strong>اضغط هنا لاختيار ملفات PDF أو صور (أو اسحبها وأفلتها)</strong>
                      <span className="form-hint">
                        تُقرأ صفحات ملفات PDF تلقائياً ويُحسب السعر فوراً قبل الإرسال
                      </span>
                    </div>
                  )}
                </label>

                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
                  <label
                    htmlFor="order-pdf-only-input"
                    className="btn btn-outline btn-sm"
                    style={{ position: "relative", cursor: "pointer" }}
                  >
                    <FileText size={15} />
                    إضافة ملف PDF مباشرة
                    <input
                      id="order-pdf-only-input"
                      type="file"
                      accept=".pdf,application/pdf"
                      multiple
                      style={{
                        position: "absolute",
                        width: 1,
                        height: 1,
                        padding: 0,
                        margin: -1,
                        overflow: "hidden",
                        clip: "rect(0, 0, 0, 0)",
                        whiteSpace: "nowrap",
                        border: 0,
                      }}
                      onChange={(e) => {
                        if (e.target.files?.length) {
                          handleFilesSelected(e.target.files);
                          e.target.value = "";
                        }
                      }}
                    />
                  </label>
                  <label
                    htmlFor="order-images-only-input"
                    className="btn btn-outline btn-sm"
                    style={{ position: "relative", cursor: "pointer" }}
                  >
                    <ImageIcon size={15} />
                    إضافة صور (JPG / PNG)
                    <input
                      id="order-images-only-input"
                      type="file"
                      accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                      multiple
                      style={{
                        position: "absolute",
                        width: 1,
                        height: 1,
                        padding: 0,
                        margin: -1,
                        overflow: "hidden",
                        clip: "rect(0, 0, 0, 0)",
                        whiteSpace: "nowrap",
                        border: 0,
                      }}
                      onChange={(e) => {
                        if (e.target.files?.length) {
                          handleFilesSelected(e.target.files);
                          e.target.value = "";
                        }
                      }}
                    />
                  </label>
                </div>

                {files.length > 0 && (
                  <div className="file-list">
                    {files.map((item) => (
                      <div key={item.id} className="file-item">
                        <div className="file-info">
                          {item.isPdf ? (
                            <FileText size={22} style={{ color: "var(--danger-fg)", flexShrink: 0 }} />
                          ) : (
                            <ImageIcon size={22} style={{ color: "var(--info-fg)", flexShrink: 0 }} />
                          )}
                          <div style={{ minWidth: 0 }}>
                            <div className="file-name">{item.file.name}</div>
                            <div className="file-meta">
                              الحجم: {formatFileSize(item.file.size)} · عدد الصفحات:{" "}
                              <strong>{item.pageCount}</strong>
                              {item.error ? ` — ${item.error}` : ""}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => removeFile(item.id)}
                          aria-label={`حذف ${item.file.name}`}
                        >
                          <Trash2 size={15} />
                          حذف
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="form-group full">
                <label htmlFor="manual_pages" className="form-label">
                  عدد الأوراق / الصفحات {files.length > 0 ? "(يُقرأ تلقائياً من الملفات المرفوعة)" : "(يدوي عند عدم رفع ملف الآن)"}
                </label>
                <input
                  id="manual_pages"
                  type="number"
                  min={0}
                  max={50000}
                  className="input"
                  value={files.length > 0 ? detectedPages : manualPages}
                  readOnly={files.length > 0}
                  onChange={(e) =>
                    setManualPages(Math.max(0, Math.min(50000, Number(e.target.value) || 0)))
                  }
                />
                {files.length > 0 && (
                  <span className="form-hint">
                    مجموع الصفحات المقروءة تلقائياً من {files.length} ملف: {detectedPages} صفحة.
                  </span>
                )}
              </div>
            </>
          )}

          <div className="form-group full">
            <label htmlFor="customer_notes" className="form-label">
              ملاحظات إضافية
            </label>
            <textarea
              id="customer_notes"
              className="textarea"
              placeholder="مثال: تغليف حراري، تجليد سبايرول، طباعة صفحات محددة، موعد الاستلام المفضل..."
              value={customerNotes}
              onChange={(e) => setCustomerNotes(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Live Pricing Summary */}
      <aside className="sticky-summary">
        <div className="card">
          <h2 className="card-title">ملخص السعر التلقائي</h2>

          {selectedService?.category === "print" ? (
            <>
              <div className="summary-row">
                <span>الخدمة</span>
                <strong>{selectedService.name_ar}</strong>
              </div>
              <div className="summary-row">
                <span>اللون / الوجه</span>
                <strong>
                  {PRINT_COLOR_LABELS[printColor]} · {PRINT_SIDES_LABELS[printSides]}
                </strong>
              </div>
              <div className="summary-row">
                <span>عدد صفحات الملف (للملف)</span>
                <strong id="summary-file-pages">{breakdown.filePages} صفحة</strong>
              </div>
              <div className="summary-row">
                <span>عدد النسخ</span>
                <strong>{breakdown.copies} نسخة</strong>
              </div>
              <div className="summary-row">
                <span>إجمالي الصفحات المطبوعة</span>
                <strong>{breakdown.totalPrintedPages} صفحة</strong>
              </div>
              <div className="summary-row">
                <span>الأوراق الفعلية ({printSides === "double" ? "نصف الصفحات" : "مطابق"})</span>
                <strong id="summary-physical-sheets">{breakdown.totalPhysicalSheets} ورقة</strong>
              </div>
              <div className="summary-row">
                <span>قاعدة التسعير</span>
                <strong>{PRICING_BASIS_LABELS[breakdown.pricingBasis]}</strong>
              </div>
              <div className="summary-row">
                <span>سعر الوحدة × الوحدات المحتسبة</span>
                <strong>
                  {breakdown.isQuoteRequired
                    ? "يُحدد بالمكتب"
                    : `${formatIQD(breakdown.unitPrice)} × ${breakdown.billableUnits}`}
                </strong>
              </div>
              {breakdown.extraFee > 0 && (
                <div className="summary-row">
                  <span>رسوم إضافية</span>
                  <strong>{formatIQD(breakdown.extraFee)}</strong>
                </div>
              )}

              <div className="summary-total">
                <span>السعر النهائي التقديري</span>
                <span className="amount" id="summary-total-price">
                  {breakdown.isQuoteRequired
                    ? "يُحدد بالمكتب"
                    : formatIQD(breakdown.totalPrice)}
                </span>
              </div>
            </>
          ) : (
            <div className="alert alert-info">
              <span>
                تكلفة هذه الخدمة تُحدد رسمياً داخل المكتب بعد الاطلاع على تفاصيل الطلب.
              </span>
            </div>
          )}

          <p className="form-hint" style={{ marginTop: 12, marginBottom: 16 }}>
            الدفع نقداً داخل المكتب فقط. يُعاد التحقق من عدد الصفحات والسعر تلقائياً في الخادم عند تأكيد الطلب.
          </p>

          <button
            type="submit"
            className="btn btn-gold btn-lg"
            style={{ width: "100%" }}
            disabled={submitting || readingFiles}
            id="submit-order-btn"
          >
            {submitting ? (
              <>
                <Loader2 size={18} />
                جارٍ إرسال الطلب...
              </>
            ) : (
              <>
                <Send size={18} />
                تأكيد وإرسال الطلب
              </>
            )}
          </button>
        </div>
      </aside>
    </form>
  );
}
