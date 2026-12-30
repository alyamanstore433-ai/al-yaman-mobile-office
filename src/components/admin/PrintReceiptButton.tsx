"use client";

import { Printer } from "lucide-react";

export function PrintReceiptButton() {
  return (
    <button
      type="button"
      className="btn btn-gold"
      onClick={() => window.print()}
    >
      <Printer size={18} />
      طباعة الوصل / حفظ PDF
    </button>
  );
}
