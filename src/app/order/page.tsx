import { getServicesWithPrices, getSettings } from "@/lib/db";
import { OrderFormClient } from "@/components/OrderFormClient";

export const dynamic = "force-dynamic";

export default async function OrderPage({
  searchParams,
}: {
  searchParams: Promise<{ service?: string }>;
}) {
  const params = await searchParams;
  const services = getServicesWithPrices(false);
  const settings = getSettings();
  const initialServiceId = params.service ? Number(params.service) : undefined;

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <h1>إرسال طلب طباعة أو استنساخ</h1>
          <p>
            ارفع ملفاتك (PDF أو صور) وشاهد عدد الصفحات والسعر النهائي تلقائياً قبل إرسال الطلب.
          </p>
        </div>
      </section>
      <section className="section" style={{ paddingTop: 32 }}>
        <div className="container">
          <OrderFormClient
            services={services}
            settings={settings}
            initialServiceId={initialServiceId}
          />
        </div>
      </section>
    </>
  );
}
