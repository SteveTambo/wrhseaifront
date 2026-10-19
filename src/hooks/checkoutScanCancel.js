// @ts-check
import i18n from "../i18n";
import { canReplaceCheckoutScan } from "../lib/checkoutScan";

// The buyer cancels a QR instead of waiting for it to expire. The payment
// service decides (it refuses while a wallet may still pay it); until it
// agrees, the code stays on screen and is watched as before.
/**
 * @template {import("../lib/checkoutScan").ScanPaymentIntent} PendingScan
 * @param {{
 *   latest: { current: any },
 *   storage: { read: () => PendingScan|null, clear: () => void },
 *   pendingRef: { current: PendingScan|null },
 *   controllerRef: { current: AbortController|null },
 *   generationRef: { current: number },
 *   actionsRef: { current: { resume: () => void }|null },
 *   setScan: (scan: null) => void,
 *   setScanWaiting: (waiting: boolean) => void,
 * }} context
 */
export default function createCancelPending({
  latest,
  storage,
  pendingRef,
  controllerRef,
  generationRef,
  actionsRef,
  setScan,
  setScanWaiting,
}) {
  /** @param {(pending: PendingScan) => Promise<{ retired: boolean, reason?: string }>} cancelRemote */
  return async (cancelRemote) => {
    const pending = pendingRef.current || storage.read();
    if (!pending) return true;
    controllerRef.current?.abort();
    controllerRef.current = null;
    const generation = generationRef.current;
    const owns = () => generationRef.current === generation;
    latest.current.submissionRef.current = true;
    latest.current.setLoading(true);
    setScanWaiting(false);
    let retired = false;
    try {
      const result = await cancelRemote(pending);
      if (!owns()) return false;
      if (!result.retired) {
        latest.current.showError(
          result.reason === "not-open"
            ? i18n.t("checkout.scan.cancelPaying")
            : result.reason === "transaction-window" ||
                result.reason === "signed-attempt"
              ? i18n.t("checkout.scan.cancelWalletOpened")
              : i18n.t("checkout.scan.cancelFailed"),
        );
        return false;
      }
      retired = true;
      storage.clear();
      pendingRef.current = null;
      setScan(null);
      return true;
    } catch {
      if (owns())
        latest.current.showError(i18n.t("checkout.scan.cancelFailed"));
      return false;
    } finally {
      if (owns()) {
        latest.current.submissionRef.current = false;
        latest.current.setLoading(false);
        // Not cancelled: the code may still be paid, so keep watching it.
        if (!retired) actionsRef.current?.resume();
      }
    }
  };
}

// A new QR is offered only after the old intent can no longer be paid.
/**
 * @template {import("../lib/checkoutScan").ScanPaymentIntent} PendingScan
 * @param {{
 *   latest: { current: any },
 *   storage: { read: () => PendingScan|null, save: (scan: PendingScan) => boolean, clear: () => void },
 *   pendingRef: { current: PendingScan|null },
 *   generationRef: { current: number },
 *   setScan: (scan: null) => void,
 * }} context
 */
export function createReleaseScan({
  latest,
  storage,
  pendingRef,
  generationRef,
  setScan,
}) {
  return async () => {
    const pending = pendingRef.current || storage.read();
    if (!pending) return true;
    if (latest.current.submissionRef.current) return false;
    const generation = generationRef.current;
    const owns = () => generationRef.current === generation;
    latest.current.submissionRef.current = true;
    latest.current.setLoading(true);
    try {
      const replaceable = await canReplaceCheckoutScan(pending, () => {
        if (storage.read()?.intentId === pending.intentId)
          storage.save(pending);
      });
      if (!owns()) {
        // The account or store changed during the check. The answer is about
        // the previous owner's code (this storage is theirs), so it may be
        // recorded there, but nothing of the current owner's is touched.
        if (replaceable) storage.clear();
        return false;
      }
      if (!replaceable) {
        latest.current.showError(
          i18n.t("ui.useCheckoutScan.weAreStillCheckingThe"),
        );
        return false;
      }
      storage.clear();
      pendingRef.current = null;
      setScan(null);
      return true;
    } catch {
      if (owns())
        latest.current.showError(
          i18n.t("ui.useCheckoutScan.couldNotCheckThePrevious"),
        );
      return false;
    } finally {
      if (owns()) {
        latest.current.submissionRef.current = false;
        latest.current.setLoading(false);
      }
    }
  };
}
