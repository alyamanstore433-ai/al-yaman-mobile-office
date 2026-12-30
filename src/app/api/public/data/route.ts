import { NextResponse } from "next/server";
import { getOffers, getServicesWithPrices, getSettings } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const services = getServicesWithPrices(false);
    const offers = getOffers(true);
    const settings = getSettings();
    return NextResponse.json({ services, offers, settings });
  } catch (err) {
    console.error("public data error:", err);
    return NextResponse.json(
      { error: "تعذر تحميل بيانات المكتب حالياً." },
      { status: 500 }
    );
  }
}
