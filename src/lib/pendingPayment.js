// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
const keyFor = (flow) => `wrhse.pending-payment.${flow}`;

export function readPendingPayment(flow) {
  try {
    const raw = globalThis.sessionStorage?.getItem(keyFor(flow));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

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

export function clearPendingPayment(flow) {
  try {
    globalThis.sessionStorage?.removeItem(keyFor(flow));
  } catch {
    // Storage may be disabled.
  }
}
