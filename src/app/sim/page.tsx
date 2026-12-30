import { getServicesWithPrices } from "@/lib/db";
import { SimFormClient } from "@/components/SimFormClient";

export const dynamic = "force-dynamic";

export default function SimPage() {
  const services = getServicesWithPrices(false);
  const simService = services.find((s) => s.category === "sim") || null;

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <h1>طلب شرائح الاتصال</h1>
          <p>
            سجّل طلبك مسبقاً لخدمات زين وآسياسيل وكورك، ويتم التفعيل الرسمي داخل المكتب.
          </p>
        </div>
      </section>
      <section className="section" style={{ paddingTop: 32 }}>
        <div className="container">
          <SimFormClient simService={simService} />
        </div>
      </section>
    </>
  );
}
