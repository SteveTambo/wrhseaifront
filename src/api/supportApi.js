import { makeRequest } from "../makeRequest";

// Live support chat — see wrhseapi's controllers/support.controller.js.
// Public: a visitor doesn't need to be signed in. A chat is theirs by the
// token startSupportChat hands back, sent as x-support-token on every
// later call. AssistantWidget.jsx keeps it in sessionStorage so a reload
// picks the chat back up.

const withToken = (token) => ({ headers: { "x-support-token": token } });

// Whether an admin is online to answer — decides if "Talk to a person"
// shows at all.
export async function fetchSupportAvailability() {
  const { data } = await makeRequest.get("/support/availability");
  return Boolean(data.available);
}

// Returns { chat, token, messages }.
export async function startSupportChat(message) {
  const { data } = await makeRequest.post("/support/chats", { message });
  return data.data;
}

// Returns { chat, messages } — only messages after `after`. A 404 means
// the chat has ended (closed by support, or idle) and been deleted.
export async function fetchSupportMessages(chatId, token, after) {
  const { data } = await makeRequest.get(`/support/chats/${chatId}/messages`, {
    ...withToken(token),
    params: after ? { after } : undefined,
  });
  return data.data;
}

export async function sendSupportMessage(chatId, token, message) {
  const { data } = await makeRequest.post(
    `/support/chats/${chatId}/messages`,
    { message },
    withToken(token),
  );
  return data.data;
}

// Ends the chat, which deletes it.
export async function endSupportChat(chatId, token) {
  await makeRequest.delete(`/support/chats/${chatId}`, withToken(token));
}
