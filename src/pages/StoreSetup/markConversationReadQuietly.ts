import { markMerchantConversationRead } from "../../api/merchantMessageApi";
import type { EntityId } from "./messageTypes";

/**
 * Marks a conversation read without failing the caller: the conversation is
 * already open, so a failed mark only leaves the unread badge until the next
 * open or poll. It must never surface as "could not open".
 */
export async function markConversationReadQuietly(id: EntityId) {
  try {
    await markMerchantConversationRead(id);
    return true;
  } catch (error) {
    console.warn("Could not mark conversation read:", error);
    return false;
  }
}
