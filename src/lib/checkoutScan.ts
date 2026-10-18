import { config } from "../config";
import { createSolanaConnection } from "./solanaConnection";
import { sessionStore } from "./safeStorage";
import type { PaymentIntentResponse } from "../createPaymentIntent";

export type ScanOrder = {
  intentId: string;
  checkoutToken: string;
  orderId: string;
  date: string;
  paymentMethod: "USDC" | "HBX";
  customer: Record<string, unknown>;
  items: Array<{
    productId: number | string;
    title: string;
    size?: string;
    eventStage: string | null;
    admissionKind?: string | null;
    cinema?: Record<string, unknown> | null;
    seatIds?: string[];
    eventDate?: string | null;
    quantity: number;
    unitPriceUsdc: number;
  }>;
  totals: { subtotal: number; vat: number; fee: number; total: number };
};

export type ScanPaymentIntent = {
  intentId: string;
  paymentMethod: "USDC" | "HBX";
  expiresAt: string;
  expiryBlockHeight?: number;
};

export type PendingCheckoutScan = ScanPaymentIntent & {
  checkoutToken: string;
  order: ScanOrder;
  quote: PaymentIntentResponse["breakdown"] | null;
  // Captured after expiry: once finalized height passes this value, no
  // transaction built while the QR was payable can still land.
  expiryBlockHeight?: number;
};

const KEY = "wrhse.pending-payment.checkout-scan";

export function readCheckoutScan(): PendingCheckoutScan | null {
  try {
    const raw = sessionStore.get(KEY);
    if (typeof raw !== "string" || !raw) return null;
    const value = JSON.parse(raw) as PendingCheckoutScan;
    if (
      !value?.intentId ||
      !value.checkoutToken ||
      !value.order ||
      !Array.isArray(value.order.items) ||
      !["USDC", "HBX"].includes(value.paymentMethod) ||
      !Number.isFinite(Date.parse(value.expiresAt))
    )
      return null;
    return value;
  } catch {
    return null;
  }
}

export function saveCheckoutScan(scan: PendingCheckoutScan) {
  return sessionStore.set(KEY, JSON.stringify(scan));
}

export function clearCheckoutScan() {
  sessionStore.remove(KEY);
}

export async function createScanCheckout() {
  const [{ createIvanaCheckout }, connection] = await Promise.all([
    import("@habix/ivana-checkout"),
    createSolanaConnection(),
  ]);
  return {
    connection,
    checkout: createIvanaCheckout({
      connection,
      baseUrl: config.paymentsApiUrl,
    }),
  };
}

/** Only release an old QR after expiry, finalized blockhash expiry and two
 * empty reference checks. A cancelled browser wait never cancels a wallet. */
export async function canReplaceCheckoutScan(
  scan: ScanPaymentIntent,
  persist?: () => void,
) {
  if (Date.now() < Date.parse(scan.expiresAt)) return false;
  const { checkout, connection } = await createScanCheckout();
  const unpaid = async () => {
    try {
      const intent = await checkout.getPaymentIntent(scan.intentId);
      return intent.status === "created" || intent.status === "expired";
    } catch (error) {
      if ((error as { status?: number }).status === 404) return true;
      throw error;
    }
  };
  if (!(await unpaid())) return false;
  if (!scan.expiryBlockHeight) {
    scan.expiryBlockHeight = (
      await connection.getLatestBlockhash("confirmed")
    ).lastValidBlockHeight;
    if (persist) persist();
    else if (readCheckoutScan()?.intentId === scan.intentId)
      saveCheckoutScan(scan as PendingCheckoutScan);
    return false;
  }
  if ((await connection.getBlockHeight("finalized")) <= scan.expiryBlockHeight)
    return false;
  const { solanaPayReference } = await import("@habix/ivana-checkout");
  const { PublicKey } = await import("@solana/web3.js");
  const reference = new PublicKey(await solanaPayReference(scan.intentId));
  const signatures = await connection.getSignaturesForAddress(
    reference,
    { limit: 1 },
    "confirmed",
  );
  if (signatures.some((entry) => !entry.err)) return false;
  if (!(await unpaid())) return false;
  const recheck = await connection.getSignaturesForAddress(
    reference,
    { limit: 1 },
    "confirmed",
  );
  return !recheck.some((entry) => !entry.err);
}
