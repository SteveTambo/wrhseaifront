import {
  canReplaceCheckoutScan,
  createScanCheckout,
} from "../lib/checkoutScan";
import i18n from "../i18n";
import { asPaymentError } from "../lib/paymentTypes";

// The payment was seen on chain but the network has not finalized it yet, so
// IVANA keeps the intent open. The SDK reports that as an error without
// retrying it; wait a moment and let it look again (it finds the same
// signature). IVANA's reconciler may also finish the intent meanwhile, which
// the SDK then reports as settled.
const FINALITY_WAIT_MS = 2000;
const FINALITY_WAIT_LIMIT = 45;

/**
 * @template T
 * @param {() => Promise<T>} run
 * @param {AbortSignal} signal
 * @returns {Promise<T>}
 */
async function waitUntilFinalized(run, signal) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await run();
    } catch (error) {
      if (
        asPaymentError(error).code !== "TRANSACTION_NOT_FINALIZED" ||
        attempt >= FINALITY_WAIT_LIMIT ||
        signal.aborted
      )
        throw error;
      await new Promise((resolve) => setTimeout(resolve, FINALITY_WAIT_MS));
    }
  }
}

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
        : await waitUntilFinalized(
            () =>
              checkout.waitForSolanaPayment({
                intentId: pending.intentId,
                paymentMethod: pending.paymentMethod,
                timeoutMs:
                  Math.max(0, Date.parse(pending.expiresAt) - Date.now()) +
                  5 * 60_000,
                signal: controller.signal,
              }),
            controller.signal,
          );
      if (!active()) return;
      if (
        payment.verification.success !== true ||
        !payment.signature ||
        !payment.walletAddress
      ) {
        throw new Error(
          i18n.t("ui.checkoutScanWatcher.yourPaymentIsStillBeing"),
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
          ? i18n.t("ui.checkoutScanWatcher.thisQrCodeExpiredChoose")
          : err.code === "SOLANA_TRANSACTION_FAILED"
            ? i18n.t("ui.checkoutScanWatcher.theTransactionFailedOnThe")
            : i18n.t("ui.checkoutScanWatcher.couldNotConfirmThisPayment"),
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
