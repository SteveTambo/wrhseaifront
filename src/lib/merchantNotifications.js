const keyFor = (kind, userId) => `wrhse_last_seen_${kind}_${userId || "guest"}`;

export function getLastSeenMerchantActivity(kind, userId) {
  try {
    return Number(localStorage.getItem(keyFor(kind, userId))) || 0;
  } catch {
    return 0;
  }
}

export function markMerchantActivitySeen(kind, userId) {
  try {
    localStorage.setItem(keyFor(kind, userId), String(Date.now()));
  } catch {
    // Best effort when browser storage is unavailable.
  }
}
