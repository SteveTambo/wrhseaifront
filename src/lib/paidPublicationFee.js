/** @typedef {{ intentId: string, txSignature: string }} PaidPublicationFee */

// A publication fee that was paid on chain but not yet applied to the store.
// It outlives a reload (session storage), because the intent and signature
// can't be rebuilt from anything else: without it a merchant who paid would
// have to pay again or ask support. It is removed once the store update
// succeeds. Never put in a URL.
//
// The payment belongs to one merchant and one store (the API binds the intent
// to both), so the record carries its owner. Another account in the same tab
// neither sees it nor clears it. Records saved before owners existed carry
// none and are treated as the current owner's.
const KEY = "wrhse.paid-publication-fee";

/**
 * Who a publication payment belongs to.
 * @param {string|number|null|undefined} userId
 * @param {string|null|undefined} tenantSlug
 */
export function publicationFeeOwner(userId, tenantSlug) {
  return `${userId ?? ""}:${tenantSlug ?? ""}`;
}

const readRecord = () => {
  try {
    return JSON.parse(globalThis.sessionStorage?.getItem(KEY) || "null");
  } catch {
    return null;
  }
};

/**
 * @param {{ owner?: string }|null} record
 * @param {string} [owner]
 */
const belongsTo = (record, owner) =>
  record?.owner === undefined || record.owner === owner;

/**
 * @param {string} [owner]
 * @returns {PaidPublicationFee|null}
 */
export function readPaidPublicationFee(owner) {
  const parsed = readRecord();
  return parsed?.intentId && parsed?.txSignature && belongsTo(parsed, owner)
    ? { intentId: parsed.intentId, txSignature: parsed.txSignature }
    : null;
}

/**
 * @param {PaidPublicationFee} fee
 * @param {string} [owner]
 */
export function savePaidPublicationFee(fee, owner) {
  try {
    globalThis.sessionStorage?.setItem(
      KEY,
      JSON.stringify({
        intentId: fee.intentId,
        txSignature: fee.txSignature,
        owner,
      }),
    );
  } catch {
    // Storage may be disabled; the dialog still holds it in memory.
  }
}

/** @param {string} [owner] only this owner's record is removed */
export function clearPaidPublicationFee(owner) {
  try {
    if (!belongsTo(readRecord(), owner)) return;
    globalThis.sessionStorage?.removeItem(KEY);
  } catch {
    // Storage may be disabled.
  }
}
