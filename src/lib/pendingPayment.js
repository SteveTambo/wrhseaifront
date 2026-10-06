/** @typedef {import("./paymentTypes").PaymentFlow} PaymentFlow */
/** @typedef {import("./paymentTypes").PendingPayment} PendingPayment */

/** @param {PaymentFlow} flow */
const keyFor = (flow) => `wrhse.pending-payment.${flow}`;

/**
 * A flow that passes `owner` sees only attempts saved by that owner (or saved
 * before owners existed); another account's attempt is left in place.
 * @param {PaymentFlow} flow
 * @param {string} [owner]
 * @returns {PendingPayment|null}
 */
export function readPendingPayment(flow, owner) {
  try {
    const raw = globalThis.sessionStorage?.getItem(keyFor(flow));
    const payment = raw ? JSON.parse(raw) : null;
    if (
      owner !== undefined &&
      payment?.owner !== undefined &&
      payment.owner !== owner
    ) {
      return null;
    }
    return payment;
  } catch {
    return null;
  }
}

/** @param {PaymentFlow} flow @param {PendingPayment} payment */
export function savePendingPayment(flow, payment) {
  try {
    globalThis.sessionStorage?.setItem(
      keyFor(flow),
      JSON.stringify({ ...payment, savedAt: Date.now() }),
    );
  } catch {
    // Storage may be disabled; the current page's verify request still runs.
  }
}

/** @param {PaymentFlow} flow */
export function clearPendingPayment(flow) {
  try {
    globalThis.sessionStorage?.removeItem(keyFor(flow));
  } catch {
    // Storage may be disabled.
  }
}
