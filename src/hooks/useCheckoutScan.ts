import { useEffect, useRef, useState } from "react";
import i18n from "../i18n";
import { apiErrorMessage } from "../lib/apiErrorMessage";
import {
  clearCheckoutScan,
  readCheckoutScan,
  saveCheckoutScan,
} from "../lib/checkoutScan";
import type {
  PendingCheckoutScan,
  ScanPaymentIntent,
} from "../lib/checkoutScan";
import createCheckoutScanWatcher from "./checkoutScanWatcher";
import createCancelPending, { createReleaseScan } from "./checkoutScanCancel";

export type ScanPayment = {
  signature: string;
  walletAddress: string;
  verification: Record<string, unknown>;
};

export type ScanStorage<PendingScan> = {
  read: () => PendingScan | null;
  save: (scan: PendingScan) => boolean;
  clear: () => void;
};

export type CheckoutScanOptions<
  PendingScan extends ScanPaymentIntent = PendingCheckoutScan,
> = {
  storage?: ScanStorage<PendingScan>;
  scope?: string;
  enabled?: boolean;
  submissionRef: { current: boolean };
  setLoading: (value: boolean) => void;
  showError: (message: string) => void;
  onPaid: (
    scan: PendingScan,
    payment: ScanPayment,
  ) => void | boolean | Promise<void | boolean>;
  recoverPaid: (scan: PendingScan) => Promise<ScanPayment>;
};

export type ScanLatest<PendingScan extends ScanPaymentIntent> = {
  current: CheckoutScanOptions<PendingScan>;
};

export default function useCheckoutScan<
  PendingScan extends ScanPaymentIntent = PendingCheckoutScan,
>(options: CheckoutScanOptions<PendingScan>) {
  const storage: ScanStorage<PendingScan> =
    options.storage ||
    ({
      read: readCheckoutScan,
      save: saveCheckoutScan,
      clear: clearCheckoutScan,
    } as unknown as ScanStorage<PendingScan>);
  const latest = useRef(options);
  latest.current = options;
  const [scan, setScan] = useState<(PendingScan & { qrUrl: string }) | null>(
    null,
  );
  const [scanWaiting, setScanWaiting] = useState(false);
  const pendingRef = useRef<PendingScan | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const actionsRef = useRef<{ resume: () => void } | null>(null);
  // Bumped whenever the scope or visibility changes, so an operation that was
  // started for the previous account/store can tell it no longer owns the
  // shared refs and state.
  const generationRef = useRef(0);
  const watch = createCheckoutScanWatcher({
    latest,
    storage,
    pendingRef,
    controllerRef,
    setScan,
    setScanWaiting,
  });

  const cancelScan = () => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    latest.current.submissionRef.current = false;
    latest.current.setLoading(false);
    setScanWaiting(false);
    // Keep the intent and receipt snapshot: the phone can still pay it.
  };

  const resumeScan = () => {
    const pending = pendingRef.current || storage.read();
    if (!pending || latest.current.submissionRef.current) return;
    pendingRef.current = pending;
    const controller = new AbortController();
    controllerRef.current = controller;
    latest.current.submissionRef.current = true;
    latest.current.setLoading(true);
    setScanWaiting(true);
    void watch(pending, controller, latest.current.scope);
  };
  actionsRef.current = { resume: resumeScan };

  const startScan = async (create: () => Promise<PendingScan | null>) => {
    if (latest.current.submissionRef.current) return;
    if (pendingRef.current || storage.read()) {
      resumeScan();
      return;
    }
    const controller = new AbortController();
    controllerRef.current = controller;
    latest.current.submissionRef.current = true;
    latest.current.setLoading(true);
    try {
      const pending = await create();
      if (!pending || controller.signal.aborted) return;
      if (!storage.save(pending)) {
        latest.current.showError(
          i18n.t("ui.useCheckoutScan.yourBrowserCannotSaveThis"),
        );
        return;
      }
      pendingRef.current = pending;
      setScanWaiting(true);
      await watch(pending, controller, latest.current.scope);
    } catch (error) {
      if (!controller.signal.aborted)
        latest.current.showError(
          apiErrorMessage(
            error,
            i18n.t("ui.useCheckoutScan.couldNotPrepareTheQr"),
          ),
        );
    } finally {
      if (controllerRef.current === controller) {
        controllerRef.current = null;
        latest.current.submissionRef.current = false;
        latest.current.setLoading(false);
        setScanWaiting(false);
      }
    }
  };

  const releaseScan = createReleaseScan({
    latest,
    storage,
    pendingRef,
    generationRef,
    actionsRef,
    setScan,
  });
  const cancelPending = createCancelPending({
    latest,
    storage,
    pendingRef,
    controllerRef,
    generationRef,
    actionsRef,
    setScan,
    setScanWaiting,
  });

  useEffect(() => {
    generationRef.current += 1;
    setScan(null);
    setScanWaiting(false);
    latest.current.setLoading(false);
    pendingRef.current = null;
    if (options.enabled !== false) actionsRef.current?.resume();
    return () => {
      controllerRef.current?.abort();
      controllerRef.current = null;
      latest.current.submissionRef.current = false;
    };
    // The scope identifies the account/store; reopening resumes its saved QR.
  }, [options.scope, options.enabled]);

  return {
    scan,
    scanWaiting,
    startScan,
    resumeScan,
    cancelScan,
    releaseScan,
    cancelPending,
    hasPendingScan: () => !!(pendingRef.current || storage.read()),
  };
}
