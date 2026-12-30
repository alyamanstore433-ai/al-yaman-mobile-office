import Link from "next/link";
import { Clock, MapPin, MessageCircle, Phone } from "lucide-react";
import { LogoMark } from "./Logo";
import { toWhatsAppUrl } from "@/lib/format";
import type { OfficeSettings } from "@/lib/types";

export function SiteFooter({ settings }: { settings: OfficeSettings }) {
  const waUrl = toWhatsAppUrl(
    settings.whatsapp_number,
    `السلام عليكم، أرغب بالاستفسار من ${settings.office_name}`
  );

  return (
    <footer className="site-footer no-print">
      <div className="container">
        <div className="footer-grid">
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
              <LogoMark size={44} />
              <div>
                <div style={{ fontWeight: 800, color: "#fff", fontSize: "1.05rem" }}>
                  {settings.office_name}
                </div>
                <div style={{ fontSize: "0.7rem", color: "#dfba62", letterSpacing: "0.1em", direction: "ltr", textAlign: "right" }}>
                  {settings.office_name_en}
                </div>
              </div>
            </div>
            <p style={{ fontSize: "0.9rem", lineHeight: 1.8, maxWidth: 380 }}>
              {settings.tagline}
            </p>
          </div>

          <div>
            <div className="footer-title">روابط سريعة</div>
            <div className="footer-links">
              <Link href="/">الصفحة الرئيسية</Link>
              <Link href="/order">إرسال طلب طباعة واستنساخ</Link>
              <Link href="/sim">طلب شريحة اتصال</Link>
              <Link href="/track">متابعة الطلب</Link>
              <Link href="/admin">لوحة تحكم الإدارة</Link>
            </div>
          </div>

          <div>
            <div className="footer-title">بيانات التواصل</div>
            <div className="footer-links">
              <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                <MapPin size={17} style={{ marginTop: 4, flexShrink: 0, color: "#dfba62" }} />
                <span>{settings.address}</span>
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <Clock size={17} style={{ flexShrink: 0, color: "#dfba62" }} />
                <span>{settings.working_hours}</span>
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <Phone size={17} style={{ flexShrink: 0, color: "#dfba62" }} />
                <span dir="ltr">
                  <a href={`tel:${settings.phone_primary}`}>{settings.phone_primary}</a>
                  {settings.phone_secondary && (
                    <>
                      {" · "}
                      <a href={`tel:${settings.phone_secondary}`}>{settings.phone_secondary}</a>
                    </>
                  )}
                </span>
              </div>
              <div style={{ marginTop: 6 }}>
                <a href={waUrl} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp btn-sm">
                  <MessageCircle size={16} />
                  تواصل عبر واتساب
                </a>
              </div>
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <span>
            © {new Date().getFullYear()} {settings.office_name} — جميع الحقوق محفوظة.
          </span>
          <span dir="ltr">{settings.office_name_en}</span>
        </div>
      </div>
    </footer>
  );
}
