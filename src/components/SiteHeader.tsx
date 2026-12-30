"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { LogoMark } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";
import type { OfficeSettings } from "@/lib/types";

const NAV_ITEMS = [
  { href: "/", label: "الرئيسية" },
  { href: "/#services", label: "الخدمات" },
  { href: "/#offers", label: "العروض" },
  { href: "/order", label: "طلب طباعة" },
  { href: "/sim", label: "شرائح الاتصال" },
  { href: "/track", label: "متابعة الطلب" },
  { href: "/admin", label: "لوحة الإدارة" },
];

export function SiteHeader({ settings }: { settings: OfficeSettings }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <header className="site-header no-print">
      <div className="container header-inner">
        <Link href="/" className="brand-link" onClick={() => setOpen(false)}>
          <LogoMark size={42} />
          <div className="brand-text">
            <span className="brand-title">{settings.office_name}</span>
            <span className="brand-sub">{settings.office_name_en}</span>
          </div>
        </Link>

        <nav className="nav-desktop" aria-label="القائمة الرئيسية">
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href.split("#")[0]) && item.href !== "/#services" && item.href !== "/#offers";
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`nav-link${active ? " active" : ""}`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="header-actions">
          <ThemeToggle />
          <Link href="/order" className="btn btn-gold btn-sm header-cta-desktop">
            إرسال طلب جديد
          </Link>
          <button
            type="button"
            className="icon-btn mobile-menu-btn"
            aria-label={open ? "إغلاق القائمة" : "فتح القائمة"}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      <div className={`mobile-drawer${open ? " open" : ""}`}>
        {NAV_ITEMS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="nav-link"
            onClick={() => setOpen(false)}
          >
            {item.label}
          </Link>
        ))}
        <Link
          href="/order"
          className="btn btn-gold"
          style={{ marginTop: 8, width: "100%" }}
          onClick={() => setOpen(false)}
        >
          إرسال طلب جديد
        </Link>
      </div>
    </header>
  );
}
