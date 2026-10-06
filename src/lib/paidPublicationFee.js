/** @typedef {{ intentId: string, txSignature: string }} PaidPublicationFee */

// A publication fee that was paid on chain but not yet applied to the store.
// It outlives a reload (session storage), because the intent and signature
// can't be rebuilt from anything else: without it a merchant who paid would
// have to pay again or ask support. It is removed once the store update
// succeeds. Never put in a URL.
//
// The payment belongs to one merchant and one store (the API binds the intent
// to both), so each owner has a slot of their own. Another account in the same
// tab can neither see it, overwrite it nor clear it. A record under the bare
// key was saved before owners had slots and is treated as the current
// owner's, as before.
const KEY = "wrhse.paid-publication-fee";
const keyFor = (/** @type {string|undefined} */ owner) =>
  owner === undefined ? KEY : `${KEY}.${owner}`;

/**
 * Who a publication payment belongs to.
 * @param {string|number|null|undefined} userId
 * @param {string|null|undefined} tenantSlug
 */
export function publicationFeeOwner(userId, tenantSlug) {
  return `${userId ?? ""}:${tenantSlug ?? ""}`;
}

/** @param {string} key */
const readKey = (key) => {
  try {
    return JSON.parse(globalThis.sessionStorage?.getItem(key) || "null");
  } catch {
    return null;
  }
};

/**
 * @param {{ owner?: string }|null} record the bare-key record
 * @param {string} [owner]
 */
const legacyBelongsTo = (record, owner) =>
  record?.owner === undefined || record.owner === owner;

/** @param {{ intentId?: string, txSignature?: string }|null} record */
const asFee = (record) =>
  record?.intentId && record?.txSignature
    ? { intentId: record.intentId, txSignature: record.txSignature }
    : null;

/**
 * @param {string} [owner]
 * @returns {PaidPublicationFee|null}
 */
export function readPaidPublicationFee(owner) {
  if (owner !== undefined) {
    const own = asFee(readKey(keyFor(owner)));
    if (own) return own;
  }
  const bare = readKey(KEY);
  return legacyBelongsTo(bare, owner) ? asFee(bare) : null;
}

/**
 * @param {PaidPublicationFee} fee
 * @param {string} [owner]
 */
export function savePaidPublicationFee(fee, owner) {
  try {
    globalThis.sessionStorage?.setItem(
      keyFor(owner),
      JSON.stringify({ intentId: fee.intentId, txSignature: fee.txSignature }),
    );
  } catch {
    // Storage may be disabled; the dialog still holds it in memory.
  }
}

/** @param {string} [owner] only this owner's record is removed */
export function clearPaidPublicationFee(owner) {
  try {
    if (owner !== undefined)
      globalThis.sessionStorage?.removeItem(keyFor(owner));
    if (legacyBelongsTo(readKey(KEY), owner)) {
      globalThis.sessionStorage?.removeItem(KEY);
    }
  } catch {
    // Storage may be disabled.
  }
}
