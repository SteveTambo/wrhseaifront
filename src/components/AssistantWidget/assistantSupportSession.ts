import { sessionStore } from "../../lib/safeStorage";
import type { SupportMessage } from "../../api/supportApi";

const SUPPORT_SESSION_KEY = "wrhse.supportChat";

export interface SupportChatState {
  chatId: string;
  token: string;
  status: "WAITING" | "ACTIVE";
  messages: SupportMessage[];
}

export interface SavedSupportSession {
  chatId: string;
  token: string;
  accountId?: string;
}

export interface AssistantMessage {
  id: string;
  role: "assistant" | "buyer";
  text: string;
  products?: {
    id: string | number;
    title?: string;
    price?: string | number | null;
  }[];
}

export function readSupportSession(): SavedSupportSession | null {
  try {
    const saved = JSON.parse(
      sessionStore.get(SUPPORT_SESSION_KEY, "null") ?? "null",
    ) as SavedSupportSession | null;
    return saved?.chatId && saved?.token ? saved : null;
  } catch {
    return null;
  }
}

export function writeSupportSession(session: SavedSupportSession | null) {
  if (session) sessionStore.set(SUPPORT_SESSION_KEY, JSON.stringify(session));
  else sessionStore.remove(SUPPORT_SESSION_KEY);
}

export function mergeSupportMessages(
  previous: SupportMessage[],
  incoming: SupportMessage[],
) {
  const seen = new Set(previous.map((message) => message.id));
  const added = incoming.filter((message) => !seen.has(message.id));
  return added.length
    ? [...previous, ...added].sort((a, b) => a.id - b.id)
    : previous;
}
