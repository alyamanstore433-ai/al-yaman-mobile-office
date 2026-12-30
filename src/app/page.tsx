import Link from "next/link";
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Clock,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  PhoneCall,
  Search,
  Send,
} from "lucide-react";
import { getOffers, getServicesWithPrices, getSettings } from "@/lib/db";
import {
  formatDateAr,
  formatIQD,
  PRICING_BASIS_LABELS,
  toWhatsAppUrl,
} from "@/lib/format";
import { ServiceIcon } from "@/components/ServiceIcon";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const settings = getSettings();
  const services = getServicesWithPrices(false);
  const offers = getOffers(true);

  const waUrl = toWhatsAppUrl(
    settings.whatsapp_number,
    `السلام عليكم، أرغب بالتواصل مع ${settings.office_name}`
  );

  const bookletsSvc = services.find((s) => s.slug === "booklets");
  const copySvc = services.find((s) => s.slug === "copying");

  return (
    <>
      {/* 1. Hero Section */}
      <section className="hero-section">
        <div className="container hero-grid">
          <div>
            <div className="hero-eyebrow">{settings.office_name_en}</div>
            <h1 className="hero-title">{settings.office_name}</h1>
            <p className="hero-desc">{settings.about_text}</p>

            <div className="hero-actions">
              <Link href="/order" className="btn btn-gold btn-lg">
                <Send size={19} />
                إرسال طلب جديد
              </Link>
              <Link
                href="/track"
                className="btn btn-outline btn-lg"
                style={{
                  background: "rgba(255,255,255,0.08)",
                  color: "#fff",
                  borderColor: "rgba(255,255,255,0.28)",
                }}
              >
                <Search size={19} />
                متابعة الطلب
              </Link>
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-whatsapp btn-lg"
              >
                <MessageCircle size={19} />
                واتساب
              </a>
            </div>

            <div className="hero-highlights">
              <div className="highlight-item">
                <span className="highlight-val">
                  {bookletsSvc?.price?.unit_price_bw
                    ? formatIQD(bookletsSvc.price.unit_price_bw)
                    : "50 دينار"}
                </span>
                <span className="highlight-lbl">سحب الملازم للورقة</span>
              </div>
              <div className="highlight-item">
                <span className="highlight-val">
                  {copySvc?.price?.unit_price_bw
                    ? formatIQD(copySvc.price.unit_price_bw)
                    : "250 دينار"}
                </span>
                <span className="highlight-lbl">الاستنساخ للورقة</span>
              </div>
              <div className="highlight-item">
                <span className="highlight-val">{services.length} خدمات</span>
                <span className="highlight-lbl">طباعة وموبايل وشرائح</span>
              </div>
            </div>
          </div>

          <div className="hero-media">
            <img
              src={settings.hero_image_url || "/images/office-hero.jpg"}
              alt={`صورة ${settings.office_name}`}
            />
            <div className="hero-media-caption">
              <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <MapPin size={15} style={{ color: "#dfba62" }} />
                الفلوجة - حي الجولان
              </span>
              <span style={{ color: "#dfba62", fontWeight: 700 }}>الدفع نقداً داخل المكتب</span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Services Section */}
      <section className="section" id="services">
        <div className="container">
          <div className="section-head">
            <span className="section-label">خدمات متكاملة</span>
            <h2 className="section-title">خدمات مكتب اليمان للموبايل</h2>
            <p className="section-subtitle">
              أرسل ملفاتك أو احجز خدمتك إلكترونياً واحصل على سعر تقديري دقيق ورقم طلب لمتابعة التنفيذ خطوة بخطوة.
            </p>
          </div>

          <div className="services-grid">
            {services.map((service) => {
              const targetHref =
                service.category === "sim"
                  ? "/sim"
                  : `/order?service=${service.id}`;
              const unitBw = service.price?.unit_price_bw ?? 0;
              const basisLabel = service.price
                ? PRICING_BASIS_LABELS[service.price.pricing_basis]
                : "";

              return (
                <article key={service.id} className="service-card">
                  <div className="service-icon-wrap">
                    <ServiceIcon iconKey={service.icon_key} size={24} />
                  </div>
                  <h3 className="service-name">{service.name_ar}</h3>
                  <p className="service-desc">{service.description_ar}</p>
                  <div className="service-meta">
                    <span className="price-tag">
                      {unitBw > 0
                        ? `${formatIQD(unitBw)} (${basisLabel})`
                        : "يُحدد داخل المكتب"}
                    </span>
                    <Link href={targetHref} className="btn btn-outline btn-sm">
                      اطلب الآن
                      <ArrowLeft size={14} />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. How It Works (Brief clarity) */}
      <section className="section section-alt">
        <div className="container">
          <div className="section-head">
            <span className="section-label">خطوات بسيطة</span>
            <h2 className="section-title">كيف تطلب خدمتك إلكترونياً؟</h2>
          </div>
          <div className="services-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))" }}>
            {[
              {
                num: "01",
                title: "اختر الخدمة وارفع الملفات",
                desc: "يدعم النظام رفع عدة ملفات PDF وJPG وJPEG وPNG مع قراءة عدد الصفحات تلقائياً.",
              },
              {
                num: "02",
                title: "تأكد من تفاصيل السعر",
                desc: "يتحدث السعر تلقائياً عند تغيير عدد النسخ أو نوع الطباعة أو خيار وجه واحد / وجهين.",
              },
              {
                num: "03",
                title: "استلم رقم طلبك الفريد",
                desc: "احفظ رقم الطلب لمتابعة حالته (جديد، قيد التنفيذ، جاهز للاستلام) في أي وقت.",
              },
              {
                num: "04",
                title: "استلم وادفع داخل المكتب",
                desc: "الدفع نقداً داخل المكتب عند الاستلام، وتفعيل شرائح الاتصال يتم رسمياً في المكتب.",
              },
            ].map((step) => (
              <div key={step.num} className="card" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <span style={{ fontSize: "1.4rem", fontWeight: 800, color: "var(--gold-500)" }}>
                  {step.num}
                </span>
                <h3 style={{ fontSize: "1.05rem", fontWeight: 800 }}>{step.title}</h3>
                <p style={{ fontSize: "0.9rem", color: "var(--text-secondary)" }}>{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Offers & Discounts */}
      {offers.length > 0 && (
        <section className="section" id="offers">
          <div className="container">
            <div className="section-head">
              <span className="section-label">الأكثر طلباً</span>
              <h2 className="section-title">العروض والخصومات الحالية</h2>
              <p className="section-subtitle">
                عروض محدثة مباشرة من إدارة مكتب اليمان للموبايل لخدمة الطلبة والمراجعين.
              </p>
            </div>

            <div className="offers-grid">
              {offers.map((offer) => (
                <article key={offer.id} className="offer-card">
                  <div className="offer-img-wrap">
                    <img
                      src={offer.image_url || "/images/offer-printing.jpg"}
                      alt={offer.title_ar}
                    />
                    {offer.discount_badge && (
                      <span className="offer-badge">{offer.discount_badge}</span>
                    )}
                  </div>
                  <div className="offer-body">
                    <h3 className="offer-title">{offer.title_ar}</h3>
                    <p className="offer-desc">{offer.description_ar}</p>
                    <div className="offer-expiry">
                      <CalendarClock size={15} />
                      <span>
                        {offer.expires_at
                          ? `ساري حتى ${formatDateAr(offer.expires_at)}`
                          : "عرض مستمر"}
                      </span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 5. Contact & Location Section */}
      <section className="section section-alt" id="contact">
        <div className="container">
          <div className="section-head">
            <span className="section-label">يسعدنا خدمتكم</span>
            <h2 className="section-title">العنوان وأرقام التواصل وساعات العمل</h2>
          </div>

          <div className="contact-grid">
            <div className="info-panel">
              <div className="info-row">
                <div className="info-icon">
                  <MapPin size={20} />
                </div>
                <div>
                  <div className="info-label">عنوان المكتب</div>
                  <div className="info-value">{settings.address}</div>
                </div>
              </div>

              <div className="info-row">
                <div className="info-icon">
                  <Phone size={20} />
                </div>
                <div style={{ width: "100%" }}>
                  <div className="info-label" style={{ marginBottom: 6 }}>
                    أرقام الهاتف المباشرة
                  </div>
                  <div className="phone-list">
                    <a href={`tel:${settings.phone_primary}`} className="phone-chip">
                      <PhoneCall size={14} />
                      {settings.phone_primary}
                    </a>
                    {settings.phone_secondary && (
                      <a href={`tel:${settings.phone_secondary}`} className="phone-chip">
                        <PhoneCall size={14} />
                        {settings.phone_secondary}
                      </a>
                    )}
                  </div>
                </div>
              </div>

              <div className="info-row">
                <div className="info-icon">
                  <Clock size={20} />
                </div>
                <div>
                  <div className="info-label">ساعات العمل</div>
                  <div className="info-value">{settings.working_hours}</div>
                </div>
              </div>

              <div className="info-row">
                <div className="info-icon">
                  <CheckCircle2 size={20} />
                </div>
                <div>
                  <div className="info-label">طريقة الدفع</div>
                  <div className="info-value">نقداً داخل المكتب عند الاستلام أو بدفع عربون</div>
                </div>
              </div>
            </div>

            <div className="contact-cta-panel">
              <div>
                <h3>جاهزون لاستقبال طلبك الآن</h3>
                <p>
                  أرسل طلبك مباشرة عبر الموقع أو تواصل معنا هاتفياً أو عبر واتساب، كما يمكنك فتح موقع المكتب على خرائط Google بضغطة واحدة.
                </p>
              </div>

              <div className="cta-stack">
                <Link href="/order" className="btn btn-gold">
                  <Send size={17} />
                  إرسال طلب طباعة أو استنساخ
                </Link>
                <a href={`tel:${settings.phone_primary}`} className="btn btn-outline" style={{ background: "rgba(255,255,255,0.08)", color: "#fff", borderColor: "rgba(255,255,255,0.28)" }}>
                  <PhoneCall size={17} />
                  اتصال مباشر ({settings.phone_primary})
                </a>
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-whatsapp"
                >
                  <MessageCircle size={17} />
                  المحادثة عبر واتساب
                </a>
                {settings.maps_url && (
                  <a
                    href={settings.maps_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-outline"
                    style={{ background: "transparent", color: "#dfba62", borderColor: "rgba(223,186,98,0.45)" }}
                  >
                    <Navigation size={17} />
                    الموقع على خرائط Google
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
