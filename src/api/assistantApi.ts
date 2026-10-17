import { makeRequest } from "../makeRequest";
import { detectCountry } from "../lib/detectCountry";

export interface AssistantContextMessage {
  role: "user" | "assistant";
  content: string;
}

export interface AssistantProduct {
  id: string | number;
  title?: string;
  price?: string | number | null;
}

export interface AssistantReply {
  reply: string;
  products?: AssistantProduct[];
}

// Public storefront assistant; no login needed. Sends a small context
// window and keeps no server-side state. Returns { reply, products? },
// with products only when the product search found matches.
export async function askAssistant(
  message: string,
  context: AssistantContextMessage[] = [],
): Promise<AssistantReply> {
  const { data } = await makeRequest.post<AssistantReply>("/assistant/ask", {
    message,
    context,
    buyerCountry: (await detectCountry()).toUpperCase(),
  });
  return data;
}

// Merchant assistant, scoped to the signed-in account's store (ticket and
// order lookups, counts, revenue). A 403 means no tenant, and the widget
// falls back to askAssistant.
export async function askMerchantAssistant(
  message: string,
  context: AssistantContextMessage[] = [],
): Promise<AssistantReply> {
  const { data } = await makeRequest.post<AssistantReply>(
    "/assistant/merchant-ask",
    {
      message,
      context,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    },
  );
  return data;
}
