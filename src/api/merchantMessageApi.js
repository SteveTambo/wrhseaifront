// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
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

export async function fetchMerchantConversation(id) {
  const { data } = await makeRequest.get(
    `/merchant-messages/conversations/${id}`,
  );
  return data.conversation;
}

export async function sendMerchantMessage(conversationId, text) {
  const { data } = await makeRequest.post(
    `/merchant-messages/conversations/${conversationId}/messages`,
    { text, clientId: crypto.randomUUID() },
  );
  return data.message;
}

export async function deleteMerchantConversation(conversationId) {
  await makeRequest.delete(
    `/merchant-messages/conversations/${conversationId}`,
  );
}
