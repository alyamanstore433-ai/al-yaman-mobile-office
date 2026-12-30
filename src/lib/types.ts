export type UserRole = "admin" | "staff";

export type OrderStatus =
  | "new"
  | "under_review"
  | "accepted"
  | "in_progress"
  | "ready"
  | "delivered"
  | "cancelled";

export type PaymentStatus = "unpaid" | "partial" | "paid";

export type PrintColor = "bw" | "color";
export type PrintSides = "single" | "double";
export type PricingBasis = "per_sheet" | "per_page";
export type OrderType = "print" | "sim" | "mobile";

export interface UserRecord {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  is_active: number;
  created_at: string;
}

export interface ServiceRecord {
  id: number;
  slug: string;
  name_ar: string;
  description_ar: string;
  icon_key: string;
  category: OrderType;
  requires_files: number;
  is_active: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface PriceRecord {
  id: number;
  service_id: number;
  label_ar: string;
  unit_price_bw: number;
  unit_price_color: number;
  double_sided_multiplier: number;
  pricing_basis: PricingBasis;
  extra_fee_default: number;
  notes_ar: string;
  is_active: number;
  updated_at: string;
}

export interface ServiceWithPrice extends ServiceRecord {
  price: PriceRecord | null;
}

export interface OfferRecord {
  id: number;
  title_ar: string;
  description_ar: string;
  discount_badge: string;
  image_url: string;
  expires_at: string | null;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export interface OfficeSettings {
  office_name: string;
  office_name_en: string;
  tagline: string;
  about_text: string;
  address: string;
  phone_primary: string;
  phone_secondary: string;
  whatsapp_number: string;
  maps_url: string;
  working_hours: string;
  hero_image_url: string;
  telegram_notify_status: string;
}

export interface OrderFileRecord {
  id: number;
  order_id: number;
  original_name: string;
  stored_name: string;
  mime_type: string;
  file_size: number;
  page_count: number;
  created_at: string;
}

export interface PaymentRecord {
  id: number;
  order_id: number;
  total_amount: number;
  deposit_amount: number;
  paid_amount: number;
  remaining_amount: number;
  payment_method: "cash_office";
  payment_status: PaymentStatus;
  notes: string;
  recorded_by: number | null;
  updated_at: string;
}

export interface OrderStatusHistoryRecord {
  id: number;
  order_id: number;
  status: OrderStatus;
  note: string;
  changed_by_name: string;
  created_at: string;
}

export interface OrderRecord {
  id: number;
  order_number: string;
  customer_id: number;
  customer_name: string;
  customer_phone: string;
  service_id: number;
  service_name: string;
  order_type: OrderType;
  print_type: string;
  print_color: PrintColor;
  print_sides: PrintSides;
  copies: number;
  pages_count: number;
  physical_sheets: number;
  billable_units: number;
  pricing_basis: PricingBasis;
  unit_price: number;
  subtotal: number;
  extra_fee: number;
  total_price: number;
  sim_company: string;
  sim_type: string;
  sim_service: string;
  customer_notes: string;
  internal_notes: string;
  status: OrderStatus;
  created_at: string;
  updated_at: string;
  files?: OrderFileRecord[];
  payment?: PaymentRecord | null;
  history?: OrderStatusHistoryRecord[];
  files_count?: number;
}

export interface AdminStats {
  total_orders: number;
  new_orders: number;
  in_progress_orders: number;
  ready_orders: number;
  completed_orders: number;
  cancelled_orders: number;
  total_revenue: number;
  unpaid_amount: number;
}

export interface PriceBreakdown {
  filePages: number;
  copies: number;
  totalPrintedPages: number;
  physicalSheetsPerCopy: number;
  totalPhysicalSheets: number;
  pricingBasis: PricingBasis;
  billableUnits: number;
  unitPrice: number;
  subtotal: number;
  extraFee: number;
  totalPrice: number;
  isQuoteRequired: boolean;
}
