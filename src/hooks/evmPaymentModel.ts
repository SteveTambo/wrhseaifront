import type { EvmIntent } from "../api/multichainApi";

export type Product = {
  id: string | number;
  quantity: number;
  size?: string;
  price: number;
  admissionKind?: string | null;
  seatIds?: string[];
};

export type Completed = {
  intentId: string;
  orderId: string;
  checkoutToken: string;
  date: Date;
  paymentMethod: "USDC";
  paymentChain: string;
  txSignature: string;
  walletAddress: string;
  customer: Record<string, unknown>;
  items: EvmIntent["catalogItems"];
  totals: { subtotal: number; vat: number; fee: number; total: number };
  tickets?: unknown[];
  collectionCode?: string | null;
  store?: unknown;
};

export const messageFor = (error: unknown) =>
  error instanceof Error
    ? error.message
    : "Payment could not be checked. Retain the current attempt and retry.";

export type PaymentStage = "preparing" | "wallet" | "confirming" | "verifying";
export function evmPaymentStage(text: string | null): PaymentStage | null {
  if (!text) return null;
  if (/^Confirm payment/i.test(text)) return "wallet";
  if (/^Waiting for payment/i.test(text)) return "confirming";
  if (/^Checking (payment|whether)/i.test(text)) return "verifying";
  return "preparing";
}
