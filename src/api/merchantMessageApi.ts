import { makeRequest } from "../makeRequest";
import type {
  Conversation,
  ConversationMessagesOptions,
  ConversationPage,
  EntityId,
  MerchantMessage,
} from "./merchantMessageTypes";

export async function fetchMerchantConversations({
  page = 1,
  pageSize = 10,
}: {
  page?: number;
  pageSize?: number;
} = {}): Promise<ConversationPage> {
  const { data } = await makeRequest.get("/merchant-messages/conversations", {
    params: { page, pageSize },
  });
  return data;
}

export async function createMerchantConversation(
  storeId: EntityId,
): Promise<Conversation> {
  const { data } = await makeRequest.post("/merchant-messages/conversations", {
    storeId,
  });
  return data.conversation;
}

export async function createMerchantConversationForUser(
  username: string,
): Promise<Conversation> {
  const { data } = await makeRequest.post("/merchant-messages/conversations", {
    username,
  });
  return data.conversation;
}

export async function fetchMerchantConversation(
  id: EntityId,
  options: ConversationMessagesOptions = {},
): Promise<Conversation> {
  const { data } = await makeRequest.get(
    `/merchant-messages/conversations/${id}`,
    { params: options },
  );
  return data.conversation;
}

export async function markMerchantConversationRead(
  conversationId: EntityId,
): Promise<void> {
  await makeRequest.patch(
    `/merchant-messages/conversations/${conversationId}/read`,
  );
}

export async function sendMerchantMessage(
  conversationId: EntityId,
  text: string,
  clientId?: string,
): Promise<MerchantMessage> {
  const stableClientId = clientId || crypto.randomUUID();
  const { data } = await makeRequest.post(
    `/merchant-messages/conversations/${conversationId}/messages`,
    { text, clientId: stableClientId },
  );
  return data.message;
}

export async function deleteMerchantConversation(
  conversationId: EntityId,
): Promise<void> {
  await makeRequest.delete(
    `/merchant-messages/conversations/${conversationId}`,
  );
}
