import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth";
import { getOrderFileById } from "@/lib/db";
import { readPrivateOrderFile } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await requireStaff();
  if (!user) return NextResponse.json({ error: "غير مصرح" }, { status: 401 });

  const { id } = await context.params;
  const record = getOrderFileById(Number(id));
  if (!record) return NextResponse.json({ error: "الملف غير موجود" }, { status: 404 });

  const buffer = readPrivateOrderFile(record.stored_name);
  if (!buffer) {
    return NextResponse.json({ error: "الملف غير موجود على الخادم" }, { status: 404 });
  }

  const encodedName = encodeURIComponent(record.original_name);
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": record.mime_type || "application/octet-stream",
      "Content-Disposition": `attachment; filename="order-file"; filename*=UTF-8''${encodedName}`,
      "Content-Length": String(buffer.length),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
