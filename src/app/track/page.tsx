import { TrackClient } from "@/components/TrackClient";

export const dynamic = "force-dynamic";

export default async function TrackPage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string; phone?: string }>;
}) {
  const params = await searchParams;
  return (
    <>
      <section className="page-hero">
        <div className="container">
          <h1>متابعة حالة الطلب</h1>
          <p>أدخل رقم الطلب ورقم الهاتف للاطلاع على حالة طلبك وسجل التحديثات.</p>
        </div>
      </section>
      <section className="section" style={{ paddingTop: 32 }}>
        <div className="container">
          <TrackClient initialOrder={params.order} initialPhone={params.phone} />
        </div>
      </section>
    </>
  );
}
