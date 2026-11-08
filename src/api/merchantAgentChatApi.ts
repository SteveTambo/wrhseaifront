import { http } from "./httpClient";

export type MerchantAgentChatSender = "USER" | "ASSISTANT" | "SYSTEM";
export type MerchantAgentChatJobStatus = "QUEUED" | "CLAIMED" | "FAILED";

export interface MerchantAgentChatMessage {
  id: number;
  sender: MerchantAgentChatSender;
  body: string;
  createdAt: string;
  jobId: string | null;
}

export interface MerchantAgentChatPresence {
  enabled: boolean;
  eligible: boolean;
  online: boolean;
  lastSeenAt: string | null;
}

export interface MerchantAgentChatSession {
  chat: { id: string; status: "OPEN" | "ENDED" };
  messages: MerchantAgentChatMessage[];
  workerOnline: boolean;
  jobs?: Array<{
    status: MerchantAgentChatJobStatus;
    userMessageId: number;
    errorCode: string | null;
  }>;
}

export async function fetchMerchantAgentChatPresence() {
  const { data } = await http.get<{ data: MerchantAgentChatPresence }>(
    "/merchant-agent-chat/presence",
  );
  return data.data;
}

export async function startMerchantAgentChat() {
  const { data } = await http.post<{ data: MerchantAgentChatSession }>(
    "/merchant-agent-chat/sessions",
  );
  return data.data;
}

export async function fetchMerchantAgentChatMessages(
  chatId: string,
  after?: number,
) {
  const { data } = await http.get<{ data: MerchantAgentChatSession }>(
    `/merchant-agent-chat/sessions/${chatId}/messages`,
    { params: after ? { after } : undefined },
  );
  return data.data;
}

export async function sendMerchantAgentChatMessage(
  chatId: string,
  message: string,
  clientId: string,
) {
  const { data } = await http.post<{ data: MerchantAgentChatMessage }>(
    `/merchant-agent-chat/sessions/${chatId}/messages`,
    { message, clientId },
  );
  return data.data;
}

export async function endMerchantAgentChat(chatId: string) {
  await http.delete(`/merchant-agent-chat/sessions/${chatId}`);
}
