// @ts-nocheck
const keyFor = (kind, userId) => `wrhse_last_seen_${kind}_${userId || "guest"}`;

export function getLastSeenMerchantActivity(kind, userId) {
  return Number(localStore.get(keyFor(kind, userId))) || 0;
}

export function markMerchantActivitySeen(kind, userId) {
  localStore.set(keyFor(kind, userId), Date.now());
}

const conversationReadKey = (userId) =>
  `wrhse_message_reads_${userId || "guest"}`;

// Stored as JSON: localStore keeps strings, so an object written directly
// became "[object Object]" and every read came back empty.
export function getMerchantConversationReadAt(userId) {
  try {
    const value = JSON.parse(
      localStore.get(conversationReadKey(userId)) || "{}",
    );
    return value && typeof value === "object" ? value : {};
  } catch {
    return {};
  }
}

export function markMerchantConversationSeen(
  conversationId,
  userId,
  at = Date.now(),
) {
  const current = getMerchantConversationReadAt(userId);
  localStore.set(
    conversationReadKey(userId),
    JSON.stringify({
      ...current,
      [conversationId]: Math.max(
        Number(current[conversationId]) || 0,
        Number(at) || Date.now(),
      ),
    }),
  );
}
import { localStore } from "./safeStorage";
