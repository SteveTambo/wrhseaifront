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

// Live support chat — see wrhseapi's controllers/support.controller.js.
// Public: a visitor doesn't need to be signed in. A chat is theirs by its
// token, sent as x-support-token on every later call. AssistantWidget.jsx
// keeps it in sessionStorage so a reload picks the chat back up.
//
// Every write can be resent safely: a start carries the token the browser
// made for it, and a message carries a client id, so a resend after a
// lost response finds what the first attempt made instead of doubling it.

const withToken = (token: string) => ({
  headers: { "x-support-token": token },
});

// A fresh visitor token, made here rather than by the server so a start
// that's retried carries the same one. 128 bits, base64url — the same
// shape as wrhseapi's lib/codes.js.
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

// Whether an admin is online to answer — decides if "Talk to a person"
// shows at all.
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

// Returns { chat, messages } — only messages after `after`. A 404 means
// the chat has ended (closed by support, or idle) and been deleted.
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
