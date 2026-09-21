// Ids for scans at a door (ticket redeem) or a stall (order collect).
//
// wrhseapi treats a repeat of a scan id as the same scan resent (see its
// lib/scanReplay.js): a retry after a dropped response gets the answer the
// first attempt got — "Admitted" — rather than "already used", which would
// turn away someone who paid. That makes reusing an id powerful, so it is
// only ever reused for a retry of an attempt that got no answer at all,
// and only for a short while. Any answer from the server, and anything
// older than SCAN_ID_REUSE_MS, means a fresh id: a second person showing a
// copy of the same ticket on this device is then a new scan, and refused.

export const SCAN_ID_REUSE_MS = 2 * 60 * 1000;

export function createScanIds({
  now = () => Date.now(),
  newId = () => crypto.randomUUID(),
  reuseMs = SCAN_ID_REUSE_MS,
} = {}) {
  const pending = new Map(); // key -> { id, startedAt }

  return {
    // The id to send for this attempt at `key` (kind + code).
    /** @param {string} key */
    begin(key) {
      const held = pending.get(key);
      if (held && now() - held.startedAt <= reuseMs) return held.id;
      const id = newId();
      pending.set(key, { id, startedAt: now() });
      return id;
    },
    // The server answered, whichever way: the next scan of this code is a
    // new one.
    /** @param {string} key */
    settle(key) {
      pending.delete(key);
    },
  };
}

export const scanIds = createScanIds();
