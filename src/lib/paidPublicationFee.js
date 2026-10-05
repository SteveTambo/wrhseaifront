/** @typedef {{ intentId: string, txSignature: string }} PaidPublicationFee */

// A publication fee that was paid on chain but not yet applied to the store.
// It outlives a reload (session storage), because the intent and signature
// can't be rebuilt from anything else: without it a merchant who paid would
// have to pay again or ask support. It is removed once the store update
// succeeds. Never put in a URL.
const KEY = "wrhse.paid-publication-fee";

/** @returns {PaidPublicationFee|null} */
export function readPaidPublicationFee() {
  try {
    const parsed = JSON.parse(
      globalThis.sessionStorage?.getItem(KEY) || "null",
    );
    return parsed?.intentId && parsed?.txSignature
      ? { intentId: parsed.intentId, txSignature: parsed.txSignature }
      : null;
  } catch {
    return null;
  }
}

/** @param {PaidPublicationFee} fee */
export function savePaidPublicationFee(fee) {
  try {
    globalThis.sessionStorage?.setItem(
      KEY,
      JSON.stringify({ intentId: fee.intentId, txSignature: fee.txSignature }),
    );
  } catch {
    // Storage may be disabled; the dialog still holds it in memory.
  }
}

export function clearPaidPublicationFee() {
  try {
    globalThis.sessionStorage?.removeItem(KEY);
  } catch {
    // Storage may be disabled.
  }
}
