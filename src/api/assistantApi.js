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

// Merchant-only half of the same assistant — same shape, but tenant-
// scoped: can look up a ticket/order by code and answer count/revenue
// questions against the signed-in account's OWN store. makeRequest
// already sends the auth cookie (withCredentials: true), so this is the
// only difference from askAssistant. A 403 means the account has no
// registered tenant — AssistantWidget treats that as "not a merchant"
// and falls back to askAssistant instead of surfacing it as an error.
export async function askMerchantAssistant(message) {
  const { data } = await makeRequest.post("/assistant/merchant-ask", { message });
  return data;
}
