/** @typedef {import("./paymentTypes").PaymentFlow} PaymentFlow */
/** @typedef {import("./paymentTypes").PendingPayment} PendingPayment */

/** @param {PaymentFlow} flow */
const keyFor = (flow) => `wrhse.pending-payment.${flow}`;

/**
 * @param {PaymentFlow} flow
 * @returns {PendingPayment|null}
 */
export function readPendingPayment(flow) {
  try {
    const raw = globalThis.sessionStorage?.getItem(keyFor(flow));
    return raw ? JSON.parse(raw) : null;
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
