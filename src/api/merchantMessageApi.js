import { makeRequest } from "../makeRequest";

export async function fetchMerchantConversations() {
  const { data } = await makeRequest.get("/merchant-messages/conversations");
  return data.conversations || [];
}

export async function createMerchantConversation(storeId) {
  const { data } = await makeRequest.post("/merchant-messages/conversations", { storeId });
  return data.conversation;
}

export async function fetchMerchantConversation(id) {
  const { data } = await makeRequest.get(`/merchant-messages/conversations/${id}`);
  return data.conversation;
}

export async function sendMerchantMessage(conversationId, text) {
  const { data } = await makeRequest.post(
    `/merchant-messages/conversations/${conversationId}/messages`,
    { text, clientId: crypto.randomUUID() },
  );
  return data.message;
}