import { NextResponse } from "next/server";
import {
  addStatusHistory,
  generateOrderNumber,
  getDb,
  getOrderById,
  getServiceWithPriceById,
  upsertCustomer,
} from "@/lib/db";
import { isValidIraqiPhone } from "@/lib/format";
import { calculateOrderPrice } from "@/lib/pricing";
import {
  deletePrivateOrderFile,
  MAX_FILES_PER_ORDER,
  savePrivateOrderFile,
  validateAndCountOrderFile,
  type ValidatedOrderFile,
} from "@/lib/storage";
import { notifyNewOrder } from "@/lib/telegram";
import type { PrintColor, PrintSides } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const savedStoredNames: string[] = [];

  try {
    const formData = await req.formData();

    const customerName = String(formData.get("customer_name") || "").trim();
    const customerPhone = String(formData.get("customer_phone") || "").trim();
    const serviceId = Number(formData.get("service_id") || 0);
    const printType = String(formData.get("print_type") || "عادي").trim().slice(0, 60);
    const printColorRaw = String(formData.get("print_color") || "bw");
    const printSidesRaw = String(formData.get("print_sides") || "single");
    const copies = Math.max(1, Math.min(1000, Math.floor(Number(formData.get("copies") || 1))));
    const manualPages = Math.max(0, Math.min(50000, Math.floor(Number(formData.get("manual_pages") || 0))));
    const customerNotes = String(formData.get("customer_notes") || "").trim().slice(0, 1000);
    const simCompany = String(formData.get("sim_company") || "").trim().slice(0, 80);
    const simType = String(formData.get("sim_type") || "").trim().slice(0, 80);
    const simService = String(formData.get("sim_service") || "").trim().slice(0, 120);

    if (customerName.length < 2 || customerName.length > 100) {
      return NextResponse.json(
        { error: "يرجى إدخال اسم الزبون بشكل صحيح (حرفان على الأقل)." },
        { status: 400 }
      );
    }

    if (!isValidIraqiPhone(customerPhone)) {
      return NextResponse.json(
        { error: "يرجى إدخال رقم هاتف صحيح (10 أرقام على الأقل)." },
        { status: 400 }
      );
    }

    const service = getServiceWithPriceById(serviceId);
    if (!service || !service.is_active) {
      return NextResponse.json(
        { error: "الخدمة المختارة غير متوفرة حالياً." },
        { status: 400 }
      );
    }

    const printColor: PrintColor = printColorRaw === "color" ? "color" : "bw";
    const printSides: PrintSides = printSidesRaw === "double" ? "double" : "single";

    if (service.category === "sim") {
      if (!simCompany || !simType || !simService) {
        return NextResponse.json(
          { error: "يرجى تحديد شركة الاتصال ونوع الشريحة ونوع الخدمة المطلوبة." },
          { status: 400 }
        );
      }
    }

    // Extract uploaded files
    const rawFiles = formData
      .getAll("files")
      .filter((entry): entry is File => entry instanceof File && entry.size > 0);

    if (rawFiles.length > MAX_FILES_PER_ORDER) {
      return NextResponse.json(
        { error: `الحد الأقصى هو ${MAX_FILES_PER_ORDER} ملفات في الطلب الواحد.` },
        { status: 400 }
      );
    }

    const validatedFiles: ValidatedOrderFile[] = [];
    for (const file of rawFiles) {
      const vf = await validateAndCountOrderFile(file);
      validatedFiles.push(vf);
    }

    if (service.category === "print" && validatedFiles.length === 0 && manualPages <= 0) {
      return NextResponse.json(
        { error: "يرجى رفع ملف واحد على الأقل (PDF أو صورة) أو تحديد عدد الأوراق/الصفحات." },
        { status: 400 }
      );
    }

    // Determine authoritative page count: sum of real server-counted pages from files if present
    const detectedPages = validatedFiles.reduce((acc, f) => acc + f.pageCount, 0);
    const effectivePages =
      service.category === "print"
        ? validatedFiles.length > 0
          ? detectedPages
          : manualPages
        : 0;

    // Authoritative server-side price calculation (ignores any client-submitted totals!)
    const breakdown =
      service.category === "print"
        ? calculateOrderPrice({
            priceRule: service.price,
            filePages: effectivePages,
            copies,
            printColor,
            printSides,
          })
        : {
            filePages: 0,
            copies: 1,
            totalPrintedPages: 0,
            physicalSheetsPerCopy: 0,
            totalPhysicalSheets: 0,
            pricingBasis: "per_sheet" as const,
            billableUnits: 0,
            unitPrice: 0,
            subtotal: 0,
            extraFee: service.price?.extra_fee_default || 0,
            totalPrice: service.price?.extra_fee_default || 0,
            isQuoteRequired: true,
          };

    // Save private files to disk before committing DB record
    for (const vf of validatedFiles) {
      savePrivateOrderFile(vf.storedName, vf.buffer);
      savedStoredNames.push(vf.storedName);
    }

    const db = getDb();
    let orderId = 0;
    const orderNumber = generateOrderNumber();

    db.exec("BEGIN TRANSACTION;");
    try {
      const customerId = upsertCustomer(customerName, customerPhone);

      const orderInfo = db
        .prepare(
          `INSERT INTO orders (
            order_number, customer_id, service_id, order_type,
            print_type, print_color, print_sides, copies,
            pages_count, physical_sheets, billable_units, pricing_basis,
            unit_price, subtotal, extra_fee, total_price,
            sim_company, sim_type, sim_service,
            customer_notes, internal_notes, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', 'new')`
        )
        .run(
          orderNumber,
          customerId,
          service.id,
          service.category,
          service.category === "print" ? printType : "",
          printColor,
          printSides,
          breakdown.copies,
          breakdown.filePages,
          breakdown.totalPhysicalSheets,
          breakdown.billableUnits,
          breakdown.pricingBasis,
          breakdown.unitPrice,
          breakdown.subtotal,
          breakdown.extraFee,
          breakdown.totalPrice,
          service.category === "sim" ? simCompany : "",
          service.category === "sim" ? simType : "",
          service.category === "sim" ? simService : "",
          customerNotes
        );

      orderId = Number(orderInfo.lastInsertRowid);

      const insFile = db.prepare(
        `INSERT INTO order_files (order_id, original_name, stored_name, mime_type, file_size, page_count)
         VALUES (?, ?, ?, ?, ?, ?)`
      );
      for (const vf of validatedFiles) {
        insFile.run(
          orderId,
          vf.originalName,
          vf.storedName,
          vf.mimeType,
          vf.fileSize,
          vf.pageCount
        );
      }

      db.prepare(
        `INSERT INTO payments (order_id, total_amount, deposit_amount, paid_amount, remaining_amount, payment_method, payment_status, notes)
         VALUES (?, ?, 0, 0, ?, 'cash_office', 'unpaid', '')`
      ).run(orderId, breakdown.totalPrice, breakdown.totalPrice);

      addStatusHistory(
        orderId,
        "new",
        service.category === "sim"
          ? "تم استلام طلب الشريحة بنجاح (التفعيل يتم داخل المكتب)."
          : "تم استلام الطلب الإلكتروني بنجاح.",
        "النظام"
      );

      db.exec("COMMIT;");
    } catch (txErr) {
      db.exec("ROLLBACK;");
      for (const sn of savedStoredNames) deletePrivateOrderFile(sn);
      throw txErr;
    }

    const fullOrder = getOrderById(orderId, true);
    let telegramStatus = { sent: false, configured: false };
    if (fullOrder) {
      const tg = await notifyNewOrder(fullOrder);
      telegramStatus = { sent: tg.sent, configured: tg.configured };
    }

    return NextResponse.json(
      {
        order: {
          order_number: orderNumber,
          service_name: service.name_ar,
          order_type: service.category,
          pages_count: breakdown.filePages,
          physical_sheets: breakdown.totalPhysicalSheets,
          billable_units: breakdown.billableUnits,
          pricing_basis: breakdown.pricingBasis,
          copies: breakdown.copies,
          unit_price: breakdown.unitPrice,
          subtotal: breakdown.subtotal,
          extra_fee: breakdown.extraFee,
          total_price: breakdown.totalPrice,
          is_quote_required: breakdown.isQuoteRequired,
          files_count: validatedFiles.length,
          files: validatedFiles.map((f) => ({
            original_name: f.originalName,
            file_size: f.fileSize,
            page_count: f.pageCount,
          })),
          status: "new",
        },
        telegram: telegramStatus,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("create order error:", err);
    const msg =
      err instanceof Error ? err.message : "حدث خطأ أثناء إرسال الطلب، يرجى المحاولة مجدداً.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
