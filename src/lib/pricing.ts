import type { PriceBreakdown, PriceRecord, PrintColor, PrintSides } from "./types";

export interface PricingInput {
  priceRule: PriceRecord | null | undefined;
  filePages: number;
  copies: number;
  printColor: PrintColor;
  printSides: PrintSides;
  extraFeeOverride?: number;
}

/**
 * Single authoritative pricing calculation engine used by both client preview
 * and backend order persistence. Strictly separates document pages from
 * physical sheets when printing double-sided.
 */
export function calculateOrderPrice(input: PricingInput): PriceBreakdown {
  const rule = input.priceRule;
  const safePages = Math.max(0, Math.floor(Number(input.filePages) || 0));
  const safeCopies = Math.max(1, Math.min(1000, Math.floor(Number(input.copies) || 1)));

  const physicalSheetsPerCopy =
    input.printSides === "double" ? Math.ceil(safePages / 2) : safePages;

  const totalPrintedPages = safePages * safeCopies;
  const totalPhysicalSheets = physicalSheetsPerCopy * safeCopies;

  if (!rule) {
    return {
      filePages: safePages,
      copies: safeCopies,
      totalPrintedPages,
      physicalSheetsPerCopy,
      totalPhysicalSheets,
      pricingBasis: "per_sheet",
      billableUnits: totalPhysicalSheets,
      unitPrice: 0,
      subtotal: 0,
      extraFee: Math.max(0, Math.round(input.extraFeeOverride ?? 0)),
      totalPrice: Math.max(0, Math.round(input.extraFeeOverride ?? 0)),
      isQuoteRequired: true,
    };
  }

  const baseUnitPrice =
    input.printColor === "color" ? rule.unit_price_color : rule.unit_price_bw;

  const isQuoteRequired = baseUnitPrice <= 0;
  const pricingBasis = rule.pricing_basis === "per_page" ? "per_page" : "per_sheet";

  // Double-sided multiplier only applies when admin explicitly configures one (default 1.0)
  const sidesMultiplier =
    input.printSides === "double" && rule.double_sided_multiplier > 0
      ? rule.double_sided_multiplier
      : 1;

  const effectiveUnitPrice = Math.round(baseUnitPrice * sidesMultiplier);

  const billableUnits =
    pricingBasis === "per_page" ? totalPrintedPages : totalPhysicalSheets;

  const subtotal = isQuoteRequired ? 0 : Math.round(billableUnits * effectiveUnitPrice);
  const extraFee = Math.max(
    0,
    Math.round(
      input.extraFeeOverride !== undefined ? input.extraFeeOverride : rule.extra_fee_default || 0
    )
  );
  const totalPrice = subtotal + extraFee;

  return {
    filePages: safePages,
    copies: safeCopies,
    totalPrintedPages,
    physicalSheetsPerCopy,
    totalPhysicalSheets,
    pricingBasis,
    billableUnits,
    unitPrice: effectiveUnitPrice,
    subtotal,
    extraFee,
    totalPrice,
    isQuoteRequired,
  };
}
