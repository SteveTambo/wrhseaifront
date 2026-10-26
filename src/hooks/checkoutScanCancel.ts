import i18n from "../i18n";
import { canReplaceCheckoutScan } from "../lib/checkoutScan";
import type { ScanPaymentIntent } from "../lib/checkoutScan";
import type { ScanLatest, ScanStorage } from "./useCheckoutScan";

type CancelRemote<PendingScan> = (
  pending: PendingScan,
) => Promise<{ retired: boolean; reason?: string }>;

// Why the payment service kept a code payable, in words for the buyer.
function refusalMessage(reason?: string) {
  if (reason === "not-open" || reason === "payment-seen")
    return i18n.t("checkout.scan.cancelPaying");
  if (reason === "transaction-window" || reason === "signed-attempt")
    return i18n.t("checkout.scan.cancelWalletOpened");
  return i18n.t("checkout.scan.cancelFailed");
}

// The buyer cancels a QR instead of waiting for it to expire. The payment
// service decides (it refuses while a wallet may still pay it); until it
// agrees, the code stays on screen and is watched as before.
export default function createCancelPending<
  PendingScan extends ScanPaymentIntent,
>({
  latest,
  storage,
  pendingRef,
  controllerRef,
  generationRef,
  actionsRef,
  setScan,
  setScanWaiting,
}: {
  latest: ScanLatest<PendingScan>;
  storage: Pick<ScanStorage<PendingScan>, "read" | "clear">;
  pendingRef: { current: PendingScan | null };
  controllerRef: { current: AbortController | null };
  generationRef: { current: number };
  actionsRef: { current: { resume: () => void } | null };
  setScan: (scan: null) => void;
  setScanWaiting: (waiting: boolean) => void;
}) {
  return async (cancelRemote: CancelRemote<PendingScan>) => {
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
        latest.current.showError(refusalMessage(result.reason));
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

// A new QR is offered only once the old intent can no longer be paid. The
// payment service answers that at once (it retires the intent unless a payment
// for it is already on its way), so "New QR code" works immediately, even
// right after a scan. Only when it cannot be asked does the browser fall back
// to waiting out expiry and checking the chain itself.
export function createReleaseScan<PendingScan extends ScanPaymentIntent>({
  latest,
  storage,
  pendingRef,
  generationRef,
  actionsRef,
  setScan,
}: {
  latest: ScanLatest<PendingScan>;
  storage: ScanStorage<PendingScan>;
  pendingRef: { current: PendingScan | null };
  generationRef: { current: number };
  actionsRef?: { current: { resume: () => void } | null };
  setScan: (scan: null) => void;
}) {
  return async (cancelRemote?: CancelRemote<PendingScan>) => {
    const pending = pendingRef.current || storage.read();
    if (!pending) return true;
    if (latest.current.submissionRef.current) return false;
    const generation = generationRef.current;
    const owns = () => generationRef.current === generation;
    latest.current.submissionRef.current = true;
    latest.current.setLoading(true);
    let refused = false;
    try {
      const answer = cancelRemote
        ? await cancelRemote(pending).catch(() => null)
        : null;
      if (owns() && answer && !answer.retired && answer.reason !== "refused") {
        latest.current.showError(refusalMessage(answer.reason));
        // Still payable: keep watching it after the finally block lets go.
        refused = true;
        return false;
      }
      const replaceable =
        answer?.retired ||
        (await canReplaceCheckoutScan(pending, () => {
          if (storage.read()?.intentId === pending.intentId)
            storage.save(pending);
        }));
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
        if (refused) actionsRef?.current?.resume();
      }
    }
  };
}
