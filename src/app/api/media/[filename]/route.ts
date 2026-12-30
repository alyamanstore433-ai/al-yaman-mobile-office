import { NextResponse } from "next/server";
import { readPublicMediaImage } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;
  const item = readPublicMediaImage(filename);
  if (!item) {
    return NextResponse.json({ error: "الصورة غير موجودة" }, { status: 404 });
  }
  return new NextResponse(new Uint8Array(item.buffer), {
    status: 200,
    headers: {
      "Content-Type": item.mime,
      "Cache-Control": "public, max-age=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
