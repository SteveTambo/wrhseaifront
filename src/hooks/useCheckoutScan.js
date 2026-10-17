// @ts-check
import { useEffect, useRef, useState } from "react";
import {
  canReplaceCheckoutScan,
  clearCheckoutScan,
  readCheckoutScan,
  saveCheckoutScan,
} from "../lib/checkoutScan";
import createCheckoutScanWatcher from "./checkoutScanWatcher";

/** @typedef {{ signature: string, walletAddress: string, verification: Record<string, unknown> }} ScanPayment */

/**
 * @template {import("../lib/checkoutScan").ScanPaymentIntent} [PendingScan=import("../lib/checkoutScan").PendingCheckoutScan]
 * @param {{
 * storage?: { read: () => PendingScan|null, save: (scan: PendingScan) => boolean, clear: () => void },
 * scope?: string, enabled?: boolean,
 * submissionRef: { current: boolean },
 * setLoading: (value: boolean) => void,
 * showError: (message: string) => void,
 * onPaid: (scan: PendingScan, payment: ScanPayment) => void,
 * recoverPaid: (scan: PendingScan) => Promise<ScanPayment>,
 * }} options
 */
export default function useCheckoutScan(options) {
  const storage =
    options.storage ||
    /** @type {{ read: () => PendingScan|null, save: (scan: PendingScan) => boolean, clear: () => void }} */ (
      /** @type {unknown} */ ({
        read: readCheckoutScan,
        save: saveCheckoutScan,
        clear: clearCheckoutScan,
      })
    );
  const latest = useRef(options);
  latest.current = options;
  const [scan, setScan] = useState(
    /** @type {(PendingScan & { qrUrl: string })|null} */ (null),
  );
  const [scanWaiting, setScanWaiting] = useState(false);
  const pendingRef = useRef(/** @type {PendingScan|null} */ (null));
  const controllerRef = useRef(/** @type {AbortController|null} */ (null));
  const actionsRef = useRef(/** @type {{ resume: () => void }|null} */ (null));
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

  /** @param {() => Promise<PendingScan|null>} create */
  const startScan = async (create) => {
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
          "Your browser cannot save this checkout for recovery. Allow session storage or use a connected wallet.",
        );
        return;
      }
      pendingRef.current = pending;
      setScanWaiting(true);
      await watch(pending, controller, latest.current.scope);
    } catch {
      if (!controller.signal.aborted)
        latest.current.showError(
          "Could not prepare the QR code. Please try again.",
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

  // A new QR is offered only after the old intent can no longer be paid.
  const releaseScan = async () => {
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
          "We are still checking the previous QR payment. This can take a minute or two while the network settles; the code clears on its own, or choose New QR code again. Do not pay twice.",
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
          "Could not check the previous payment. Please wait and recheck; do not pay again yet.",
        );
      return false;
    } finally {
      if (owns()) {
        latest.current.submissionRef.current = false;
        latest.current.setLoading(false);
      }
    }
  };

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
    hasPendingScan: () => !!(pendingRef.current || storage.read()),
  };
}
