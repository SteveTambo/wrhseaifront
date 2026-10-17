// Last time this device viewed the Orders tab, per account. Drives the
// "new orders" badge (Navbar.jsx); OrdersList.jsx updates it. Local only.
import { localStore } from "./safeStorage";

const keyFor = (userId: string | number) => `wrhse_orders_last_seen_${userId}`;

export function getLastSeenOrdersAt(
  userId: string | number | null | undefined,
): number {
  if (!userId) return 0;
  const raw = localStore.get(keyFor(userId));
  return raw ? Number(raw) : 0;
}

export function markOrdersSeen(
  userId: string | number | null | undefined,
): void {
  if (!userId) return;
  localStore.set(keyFor(userId), Date.now());
}
