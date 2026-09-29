export interface SupportMessage {
  id: number;
  sender: "USER" | "ADMIN" | "SYSTEM";
  body: string;
  createdAt: string;
}
export interface SupportConversation {
  chat: { id: string; status: "WAITING" | "ACTIVE" };
  messages: SupportMessage[];
}
import { makeRequest } from "../makeRequest";

// Live support chat (wrhseapi's support.controller.js). No login: a chat
// belongs to whoever holds its token, sent as x-support-token.
//
// Writes are safe to resend: starts carry a client-made token and messages
// a client id, so a retry finds the original instead of duplicating it.

const withToken = (token: string) => ({
  headers: { "x-support-token": token },
});

// Made client-side so a retried start reuses it. 128-bit base64url, like
// wrhseapi's lib/codes.js.
export function newSupportToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let binary = "";
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

// Whether an admin is online, which decides if "Talk to a person" shows.
export async function fetchSupportAvailability() {
  const { data } = await makeRequest.get("/support/availability");
  return Boolean(data.available);
}

// Returns { chat, token, messages }.
export async function startSupportChat(message: string, token?: string) {
  const { data } = await makeRequest.post<{
    data: SupportConversation & { token: string };
  }>("/support/chats", { message, token });
  return data.data;
}

// { chat, messages } after `after`. 404 means the chat ended and was
// deleted.
export async function fetchSupportMessages(
  chatId: string,
  token: string,
  after?: number,
) {
  const { data } = await makeRequest.get<{ data: SupportConversation }>(
    `/support/chats/${chatId}/messages`,
    {
      ...withToken(token),
      params: after ? { after } : undefined,
    },
  );
  return data.data;
}

export async function sendSupportMessage(
  chatId: string,
  token: string,
  message: string,
  clientId?: string,
) {
  const { data } = await makeRequest.post<{ data: SupportMessage }>(
    `/support/chats/${chatId}/messages`,
    { message, clientId },
    withToken(token),
  );
  return data.data;
}

// Ends the chat, which deletes it.
export async function endSupportChat(chatId: string, token: string) {
  await makeRequest.delete(`/support/chats/${chatId}`, withToken(token));
}
