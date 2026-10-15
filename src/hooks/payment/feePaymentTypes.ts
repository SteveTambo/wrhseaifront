import type { PendingPaymentScan } from "../../lib/paymentScan";

export type FeePaymentMethod = "USDC" | "HBX";
export type FeePaymentStep = "PAY" | "SAVE_PENDING" | "SUCCESS";
export type FeeProcessingStep = "preparing" | "wallet" | "verifying";

/** A fee that has been paid, or was already paid according to the API. */
export interface HeldFee {
  intentId: string | null;
  txSignature?: string;
}

export interface FeeIntent {
  intentId: string;
  alreadyPaid?: boolean;
}

export interface FeePaymentDetails {
  paymentMethod: FeePaymentMethod;
  walletAddress: string | null;
  scan?: PendingPaymentScan<Record<string, never>>;
}

export interface FeePaymentOptions {
  owner: string;
  open: boolean;
  initialStep?: FeePaymentStep;
  initialMethod?: FeePaymentMethod;
  onPaid: (fee: HeldFee) => Promise<unknown> | unknown;
  onClose: (submitted: boolean) => void;
  createIntent: (
    idempotencyKey: string,
    replaceIntentId: string | null,
  ) => Promise<FeeIntent>;
  onPaymentConfirmed?: (fee: HeldFee, details: FeePaymentDetails) => void;
  onOwnerChange?: () => void;
  messages?: {
    paymentStart: string;
    paidUpdateFailure: string;
    retryUpdateFailure: string;
  };
}
