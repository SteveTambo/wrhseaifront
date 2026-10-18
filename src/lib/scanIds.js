// Ids for door and stall scans. The API treats a repeated scan id as a
// resend and returns the original answer (lib/scanReplay.js), so a retry
// after a dropped response still says "Admitted". An id is only reused for
// a retry that got no response, within SCAN_ID_REUSE_MS; otherwise a copy
// of the same ticket would be admitted twice.

export const SCAN_ID_REUSE_MS = 2 * 60 * 1000;

/**
 * @param {{ now?: () => number, newId?: () => string, reuseMs?: number }} [options]
 */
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
