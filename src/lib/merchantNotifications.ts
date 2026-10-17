import { localStore } from "./safeStorage";

type UserId = string | number | null | undefined;
type ConversationReadAt = Record<string, number>;

const keyFor = (kind: string, userId: UserId) =>
  `wrhse_last_seen_${kind}_${userId || "guest"}`;

export function getLastSeenMerchantActivity(
  kind: string,
  userId: UserId,
): number {
  return Number(localStore.get(keyFor(kind, userId))) || 0;
}

export function markMerchantActivitySeen(kind: string, userId: UserId): void {
  localStore.set(keyFor(kind, userId), Date.now());
}

const conversationReadKey = (userId: UserId) =>
  `wrhse_message_reads_${userId || "guest"}`;

// Stored as JSON: localStore keeps strings, so an object written directly
// became "[object Object]" and every read came back empty.
export function getMerchantConversationReadAt(
  userId: UserId,
): ConversationReadAt {
  try {
    const parsed: unknown = JSON.parse(
      localStore.get(conversationReadKey(userId)) || "{}",
    );
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
      return {};

    return Object.fromEntries(
      Object.entries(parsed).flatMap(([conversationId, value]) => {
        const timestamp = Number(value);
        return Number.isFinite(timestamp) && timestamp > 0
          ? [[conversationId, timestamp]]
          : [];
      }),
    );
  } catch {
    return {};
  }
}

export function markMerchantConversationSeen(
  conversationId: string | number,
  userId: UserId,
  at = Date.now(),
): void {
  const current = getMerchantConversationReadAt(userId);
  localStore.set(
    conversationReadKey(userId),
    JSON.stringify({
      ...current,
      [conversationId]: Math.max(
        current[conversationId] || 0,
        Number(at) || Date.now(),
      ),
    }),
  );
}
