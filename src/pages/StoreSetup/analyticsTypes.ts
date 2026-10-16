export type AnalyticsScope = "ALL" | "LOCAL" | "GLOBAL";

export interface AnalyticsMetrics {
  sales: number;
  grossSales?: number;
  refunds?: number;
  netSales?: number;
  orders: number;
  units: number;
}

export interface AnalyticsArea {
  slug: string;
  name: string;
  sales: number;
  units: number;
  orders: number;
}

export interface AnalyticsProduct {
  productId?: string | number;
  title: string;
  sales: number;
  units: number;
  orders: number;
}

export interface AnalyticsPayment {
  method: string;
  sales: number;
  orders: number;
}

export interface AnalyticsEvent {
  productId: string | number;
  title?: string;
  eventDate?: string | null;
  sold: number;
  redeemed: number;
  valid: number;
}

export interface AnalyticsData {
  range: { from: string; to: string };
  summary: AnalyticsMetrics;
  comparison?: { previous?: Partial<AnalyticsMetrics> };
  areas?: AnalyticsArea[];
  products?: AnalyticsProduct[];
  payments?: AnalyticsPayment[];
  donations?: { amount?: number; count?: number; average?: number };
  events?: AnalyticsEvent[];
  timeline?: Array<{ date: string; sales: number; orders: number }>;
}

export interface AnalyticsAreaShare extends AnalyticsArea {
  share: number;
  color: string;
}
