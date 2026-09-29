// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
const keyFor = (kind, userId) => `wrhse_last_seen_${kind}_${userId || "guest"}`;

export function getLastSeenMerchantActivity(kind, userId) {
  return Number(localStore.get(keyFor(kind, userId))) || 0;
}

export function markMerchantActivitySeen(kind, userId) {
  localStore.set(keyFor(kind, userId), Date.now());
}
import { localStore } from "./safeStorage";
