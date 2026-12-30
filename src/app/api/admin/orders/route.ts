import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth";
import { listOrders } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = await requireStaff();
  if (!user) return NextResponse.json({ error: "غير مصرح" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search") || "";
  const status = searchParams.get("status") || "all";

  const orders = listOrders({ search, status });
  return NextResponse.json({ orders });
}
