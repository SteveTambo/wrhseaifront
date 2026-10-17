import {
  canReplaceCheckoutScan,
  createScanCheckout,
} from "../lib/checkoutScan";
import { asPaymentError } from "../lib/paymentTypes";

/** @template {import("../lib/checkoutScan").ScanPaymentIntent} PendingScan
 * @param {{ latest: { current: any }, storage: { read: () => PendingScan|null, save: (scan: PendingScan) => boolean, clear: () => void }, pendingRef: { current: PendingScan|null }, controllerRef: { current: AbortController|null }, setScan: (scan: (PendingScan & { qrUrl: string })|null) => void, setScanWaiting: (waiting: boolean) => void }} context
 */
export default function createCheckoutScanWatcher({
  latest,
  storage,
  pendingRef,
  controllerRef,
  setScan,
  setScanWaiting,
}) {
  /** @param {PendingScan} pending @param {AbortController} controller @param {string|undefined} scope */
  return async (pending, controller, scope) => {
    let expiryTimer;
    const active = () =>
      controllerRef.current === controller &&
      !controller.signal.aborted &&
      latest.current.scope === scope;
    try {
      const { checkout } = await createScanCheckout();
      if (!active()) return;
      setScan({
        ...pending,
        qrUrl: checkout.solanaPayUrl(pending.intentId, pending.paymentMethod),
      });
      expiryTimer = setTimeout(
        () => {
          if (active())
            void canReplaceCheckoutScan(pending, () => {
              if (storage.read()?.intentId === pending.intentId)
                storage.save(pending);
            }).catch(() => {});
        },
        Math.max(0, Date.parse(pending.expiresAt) - Date.now()),
      );
      let alreadyPaid = false;
      try {
        alreadyPaid =
          (await checkout.getPaymentIntent(pending.intentId)).status ===
          "completed";
      } catch (error) {
        if (asPaymentError(error).status !== 404) throw error;
      }
      if (!active()) return;
      const payment = alreadyPaid
        ? await latest.current.recoverPaid(pending)
        : await checkout.waitForSolanaPayment({
            intentId: pending.intentId,
            paymentMethod: pending.paymentMethod,
            timeoutMs:
              Math.max(0, Date.parse(pending.expiresAt) - Date.now()) +
              5 * 60_000,
            signal: controller.signal,
          });
      if (!active()) return;
      if (
        payment.verification.success !== true ||
        !payment.signature ||
        !payment.walletAddress
      ) {
        throw new Error(
          "Your payment is still being checked. Please do not pay again.",
        );
      }
      latest.current.onPaid(pending, payment);
      storage.clear();
      pendingRef.current = null;
      setScan(null);
    } catch (error) {
      if (!active()) return;
      const err = asPaymentError(error);
      if (err.code === "ABORTED") return;
      latest.current.showError(
        err.code === "TIMEOUT"
          ? "This QR code expired. Choose New QR code to check the previous payment before trying again."
          : err.code === "SOLANA_TRANSACTION_FAILED"
            ? "The transaction failed on the Solana network. No payment was completed."
            : "Could not confirm this payment. Recheck payment before trying again.",
      );
    } finally {
      clearTimeout(expiryTimer);
      if (controllerRef.current === controller) {
        controllerRef.current = null;
        latest.current.submissionRef.current = false;
        latest.current.setLoading(false);
        setScanWaiting(false);
      }
    }
  };
}
