import { makeRequest } from "../makeRequest";

// Storefront assistant — public, no auth (a browsing buyer is frequently
// not logged in at all). See AssistantWidget.jsx: every question is sent
// stateless, no conversation history kept client- or server-side.
// Returns { reply, products? } — products is only present when the
// backend's product-search fallback found catalog matches (see
// wrhseapi's controllers/assistant.controller.js).
export async function askAssistant(message) {
  const { data } = await makeRequest.post("/assistant/ask", { message });
  return data;
}
