/** @typedef {import("./paymentTypes").PaymentFlow} PaymentFlow */
/** @typedef {import("./paymentTypes").PendingPayment} PendingPayment */

// A flow with owners (store publication fees) keeps one attempt per owner, so
// a second account in the same tab can't overwrite the first one's. A record
// under the bare key belongs to a flow without owners, or was saved before
// they existed.
/** @param {PaymentFlow} flow @param {string} [owner] */
const keyFor = (flow, owner) =>
  owner === undefined
    ? `wrhse.pending-payment.${flow}`
    : `wrhse.pending-payment.${flow}.${owner}`;

/** @param {string} key */
const readKey = (key) => {
  try {
    const raw = globalThis.sessionStorage?.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

/**
 * A flow that passes `owner` sees only its own attempt, or one saved before
 * owners existed; another account's attempt is left in place.
 * @param {PaymentFlow} flow
 * @param {string} [owner]
 * @returns {PendingPayment|null}
 */
export function readPendingPayment(flow, owner) {
  if (owner !== undefined) {
    const own = readKey(keyFor(flow, owner));
    if (own) return own;
  }
  const bare = readKey(keyFor(flow));
  if (
    owner !== undefined &&
    bare?.owner !== undefined &&
    bare.owner !== owner
  ) {
    return null;
  }
  return bare;
}

/** @param {PaymentFlow} flow @param {PendingPayment} payment */
export function savePendingPayment(flow, payment) {
  try {
    globalThis.sessionStorage?.setItem(
      keyFor(flow, payment.owner),
      JSON.stringify({ ...payment, savedAt: Date.now() }),
    );
  } catch {
    // Storage may be disabled; the current page's verify request still runs.
  }
}

/** @param {PaymentFlow} flow @param {string} [owner] */
export function clearPendingPayment(flow, owner) {
  try {
    if (owner !== undefined) {
      globalThis.sessionStorage?.removeItem(keyFor(flow, owner));
    }
    const bare = readKey(keyFor(flow));
    if (
      owner === undefined ||
      bare?.owner === undefined ||
      bare.owner === owner
    ) {
      globalThis.sessionStorage?.removeItem(keyFor(flow));
    }
  } catch {
    // Storage may be disabled.
  }
}
