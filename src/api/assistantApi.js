// @ts-nocheck
import { makeRequest } from "../makeRequest";
import { detectCountry } from "../lib/detectCountry";

// Public storefront assistant; no login needed. Sends a small context
// window and keeps no server-side state. Returns { reply, products? },
// with products only when the product search found matches.
export async function askAssistant(message, context = []) {
  const { data } = await makeRequest.post("/assistant/ask", {
    message,
    context,
    buyerCountry: (await detectCountry()).toUpperCase(),
  });
  return data;
}

// Merchant assistant, scoped to the signed-in account's store (ticket and
// order lookups, counts, revenue). A 403 means no tenant, and the widget
// falls back to askAssistant.
export async function askMerchantAssistant(message, context = []) {
  const { data } = await makeRequest.post("/assistant/merchant-ask", {
    message,
    context,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
  });
  return data;
}

// @deprecated Metrics are now answered by the tenant-scoped assistant API so
// event timestamps, archived rows and large histories are handled server-side.
export async function answerTodayMerchantMetric(message) {
  void message;
  return null;
}
