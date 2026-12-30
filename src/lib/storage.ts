import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { PDFDocument } from "pdf-lib";

const BASE_DATA_DIR =
  process.env.DATA_DIR ||
  (process.env.VERCEL ? path.join("/tmp", "alyaman-data") : path.join(process.cwd(), "data"));
export const PRIVATE_UPLOADS_DIR = path.join(BASE_DATA_DIR, "uploads");
export const PUBLIC_MEDIA_DIR = path.join(BASE_DATA_DIR, "media");

export const MAX_ORDER_FILE_BYTES = 25 * 1024 * 1024; // 25 MB
export const MAX_FILES_PER_ORDER = 10;
export const MAX_MEDIA_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_EXTENSIONS = new Set([".pdf", ".jpg", ".jpeg", ".png"]);
const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/jpg",
  "image/png",
]);

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export function detectFileSignature(buf: Buffer): "pdf" | "jpg" | "png" | "unknown" {
  if (buf.length >= 4 && buf.subarray(0, 4).toString("ascii") === "%PDF") {
    return "pdf";
  }
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "jpg";
  }
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return "png";
  }
  return "unknown";
}

export function sanitizeOriginalFilename(name: string): string {
  const base = path.basename(name || "file").replace(/[\\/:*?"<>|\x00-\x1f]/g, "_");
  return base.slice(0, 180) || "file";
}

export interface ValidatedOrderFile {
  originalName: string;
  storedName: string;
  mimeType: string;
  fileSize: number;
  pageCount: number;
  buffer: Buffer;
}

export async function validateAndCountOrderFile(file: File): Promise<ValidatedOrderFile> {
  const originalName = sanitizeOriginalFilename(file.name);
  const ext = path.extname(originalName).toLowerCase();

  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new Error(`نوع الملف غير مدعوم (${originalName}). الصيغ المسموحة: PDF, JPG, JPEG, PNG`);
  }
  if (file.type && !ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
    throw new Error(`صيغة MIME غير مسموحة للملف (${originalName})`);
  }
  if (file.size <= 0) {
    throw new Error(`الملف فارغ (${originalName})`);
  }
  if (file.size > MAX_ORDER_FILE_BYTES) {
    throw new Error(`حجم الملف (${originalName}) يتجاوز الحد المسموح (25 ميجابايت)`);
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  const sig = detectFileSignature(buffer);

  if (ext === ".pdf" && sig !== "pdf") {
    throw new Error(`محتوى الملف (${originalName}) لا يطابق صيغة PDF صالحة`);
  }
  if ((ext === ".jpg" || ext === ".jpeg") && sig !== "jpg") {
    throw new Error(`محتوى الملف (${originalName}) لا يطابق صورة JPG صالحة`);
  }
  if (ext === ".png" && sig !== "png") {
    throw new Error(`محتوى الملف (${originalName}) لا يطابق صورة PNG صالحة`);
  }

  let pageCount = 1;
  let canonicalMime = "image/jpeg";

  if (sig === "pdf") {
    canonicalMime = "application/pdf";
    try {
      const pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
      pageCount = Math.max(1, pdfDoc.getPageCount());
    } catch {
      throw new Error(`تعذر قراءة صفحات ملف PDF (${originalName}). تأكد أنه غير تالف أو محمي بكلمة مرور.`);
    }
  } else if (sig === "png") {
    canonicalMime = "image/png";
    pageCount = 1;
  } else {
    canonicalMime = "image/jpeg";
    pageCount = 1;
  }

  const safeExt = sig === "pdf" ? ".pdf" : sig === "png" ? ".png" : ".jpg";
  const storedName = `${crypto.randomUUID()}${safeExt}`;

  return {
    originalName,
    storedName,
    mimeType: canonicalMime,
    fileSize: buffer.length,
    pageCount,
    buffer,
  };
}

export function savePrivateOrderFile(storedName: string, buffer: Buffer) {
  ensureDir(PRIVATE_UPLOADS_DIR);
  const safeName = path.basename(storedName);
  fs.writeFileSync(path.join(PRIVATE_UPLOADS_DIR, safeName), buffer);
}

export function readPrivateOrderFile(storedName: string): Buffer | null {
  const safeName = path.basename(storedName);
  const fullPath = path.join(PRIVATE_UPLOADS_DIR, safeName);
  if (!fs.existsSync(fullPath)) return null;
  return fs.readFileSync(fullPath);
}

export function deletePrivateOrderFile(storedName: string) {
  const safeName = path.basename(storedName);
  const fullPath = path.join(PRIVATE_UPLOADS_DIR, safeName);
  if (fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath);
  }
}

export async function savePublicMediaImage(file: File): Promise<string> {
  if (file.size <= 0 || file.size > MAX_MEDIA_BYTES) {
    throw new Error("حجم الصورة يجب أن يكون بين 1 بايت و10 ميجابايت");
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  const sig = detectFileSignature(buffer);
  if (sig !== "jpg" && sig !== "png") {
    throw new Error("يُسمح برفع صور بصيغة JPG أو PNG فقط");
  }
  ensureDir(PUBLIC_MEDIA_DIR);
  const filename = `media-${crypto.randomUUID()}.${sig}`;
  fs.writeFileSync(path.join(PUBLIC_MEDIA_DIR, filename), buffer);
  return `/api/media/${filename}`;
}

export function readPublicMediaImage(filename: string): { buffer: Buffer; mime: string } | null {
  const safe = path.basename(filename);
  if (!/^media-[a-f0-9-]+\.(jpg|png)$/.test(safe)) return null;
  const fullPath = path.join(PUBLIC_MEDIA_DIR, safe);
  if (!fs.existsSync(fullPath)) return null;
  return {
    buffer: fs.readFileSync(fullPath),
    mime: safe.endsWith(".png") ? "image/png" : "image/jpeg",
  };
}
