import { sessionStore } from "./safeStorage";
import i18n from "../i18n";
import { createScanCheckout } from "./checkoutScan";
import type { ScanPaymentIntent } from "./checkoutScan";

export type PendingPaymentScan<T> = ScanPaymentIntent & {
  totalUsdc: number;
  payload: T;
};

// Each purpose and owner has its own recovery slot. A donation must never
// become an advertising payment when both dialogs are mounted.
export function paymentScanStorage<T>(scope: string) {
  const key = `wrhse.pending-payment.scan.${scope}`;
  return {
    read(): PendingPaymentScan<T> | null {
      try {
        const raw = sessionStore.get(key);
        if (typeof raw !== "string") return null;
        const scan = JSON.parse(raw) as PendingPaymentScan<T>;
        return scan?.intentId &&
          ["USDC", "HBX"].includes(scan.paymentMethod) &&
          Number.isFinite(Date.parse(scan.expiresAt)) &&
          Number.isFinite(scan.totalUsdc) &&
          scan.totalUsdc > 0 &&
          scan.payload
          ? scan
          : null;
      } catch {
        return null;
      }
    },
    save(scan: PendingPaymentScan<T>) {
      return sessionStore.set(key, JSON.stringify(scan));
    },
    clear() {
      sessionStore.remove(key);
    },
  };
}

export async function preparePaymentScan<T>(
  intentId: string,
  paymentMethod: "USDC" | "HBX",
  payload: T,
): Promise<PendingPaymentScan<T>> {
  const { checkout } = await createScanCheckout();
  const intent = await checkout.getPaymentIntent(intentId);
  if (
    !Number.isFinite(Date.parse(intent.expiresAt)) ||
    !Number.isFinite(intent.total) ||
    intent.total <= 0
  )
    throw new Error(i18n.t("ui.paymentScan.paymentAmountOrExpiryWas"));
  return {
    intentId,
    paymentMethod,
    expiresAt: intent.expiresAt,
    totalUsdc: intent.total,
    payload,
  };
}

export async function recoverScanPayment(scan: ScanPaymentIntent) {
  const { checkout } = await createScanCheckout();
  // The reference is present even after settlement; the SDK verifies the
  // transaction it finds, including the wallet that actually scanned the QR.
  return checkout.waitForSolanaPayment({
    intentId: scan.intentId,
    paymentMethod: scan.paymentMethod,
    timeoutMs: 30_000,
  });
}
