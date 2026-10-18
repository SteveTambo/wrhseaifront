import type { CartProduct } from "../../lib/orderTotals";
import type { CinemaDetails } from "../../lib/cinema";

export type PaymentMethod = "USDC" | "HBX";
export type CheckoutCustomer = Record<string, unknown>;
export type CheckoutProduct = CartProduct & {
  eventStage?: string | null;
  eventDate?: string | null;
  admissionKind?: string | null;
  seatIds?: string[];
  size?: string;
  cinema?: CinemaDetails | null;
};
export type CheckoutInput = {
  products: CheckoutProduct[];
  customer: CheckoutCustomer;
  detectedCountry: string | undefined;
  walletAddress?: string | null;
  paymentMethod: PaymentMethod;
  validationError: string | null;
  onSuccess?: () => void;
  onQuoteChanged?: () => void;
};

export type CompletedOrder = {
  intentId: string;
  checkoutToken: string;
  orderId: string;
  date: Date;
  paymentMethod: PaymentMethod;
  txSignature: string;
  walletAddress: string;
  customer: CheckoutCustomer;
  items: Array<{
    productId: number | string;
    title: string;
    size?: string;
    eventStage: string | null;
    admissionKind?: string | null;
    cinema?: unknown;
    seatIds?: string[];
    eventDate?: string | null;
    quantity: number;
    unitPriceUsdc: number;
  }>;
  totals: { subtotal: number; vat: number; fee: number; total: number };
  paidAmount?: number;
  tickets?: unknown[];
  collectionCode?: string | null;
  store?: unknown;
};

export type SavedOrderDetails = {
  tickets?: unknown[];
  collectionCode?: string;
  store?: unknown;
};

export type ConfirmedPayment = {
  intentId: string;
  signature: string;
  walletAddress: string;
  paymentMethod: PaymentMethod;
};
