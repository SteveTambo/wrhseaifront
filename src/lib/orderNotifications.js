// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
// Tracks, per logged-in account, the last time this browser looked at
// Store Setup's Orders tab — drives the purple "new orders" badge on the
// account icon (Navbar.jsx) and is cleared by OrdersList.jsx on load.
// localStorage only (no server round trip): this is a per-device
// convenience, not a durable read/unread record.
import { localStore } from "./safeStorage";

const keyFor = (userId) => `wrhse_orders_last_seen_${userId}`;

export function getLastSeenOrdersAt(userId) {
  if (!userId) return 0;
  const raw = localStore.get(keyFor(userId));
  return raw ? Number(raw) : 0;
}

export function markOrdersSeen(userId) {
  if (!userId) return;
  localStore.set(keyFor(userId), Date.now());
}
