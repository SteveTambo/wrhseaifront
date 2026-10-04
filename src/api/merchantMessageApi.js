// @ts-nocheck
import { makeRequest } from "../makeRequest";

export async function fetchMerchantConversations({
  page = 1,
  pageSize = 10,
} = {}) {
  const { data } = await makeRequest.get("/merchant-messages/conversations", {
    params: { page, pageSize },
  });
  return data;
}

export async function createMerchantConversation(storeId) {
  const { data } = await makeRequest.post("/merchant-messages/conversations", {
    storeId,
  });
  return data.conversation;
}

export async function createMerchantConversationForUser(username) {
  const { data } = await makeRequest.post("/merchant-messages/conversations", {
    username,
  });
  return data.conversation;
}

export async function fetchMerchantConversation(id, options = {}) {
  const { data } = await makeRequest.get(
    `/merchant-messages/conversations/${id}`,
    { params: options },
  );
  return data.conversation;
}

export async function markMerchantConversationRead(conversationId) {
  await makeRequest.patch(
    `/merchant-messages/conversations/${conversationId}/read`,
  );
}

export async function sendMerchantMessage(conversationId, text, clientId) {
  const stableClientId = clientId || crypto.randomUUID();
  const { data } = await makeRequest.post(
    `/merchant-messages/conversations/${conversationId}/messages`,
    { text, clientId: stableClientId },
  );
  return data.message;
}

export async function deleteMerchantConversation(conversationId) {
  await makeRequest.delete(
    `/merchant-messages/conversations/${conversationId}`,
  );
}
