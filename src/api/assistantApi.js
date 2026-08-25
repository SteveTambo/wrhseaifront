import { makeRequest } from "../makeRequest";

// Storefront assistant — public, no auth (a browsing buyer is frequently
// not logged in at all). See AssistantWidget.jsx: every question is sent
// stateless, no conversation history kept client- or server-side.
export async function askAssistant(message) {
  const { data } = await makeRequest.post("/assistant/ask", { message });
  return data.reply;
}
