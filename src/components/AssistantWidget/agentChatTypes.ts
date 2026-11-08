import type {
  MerchantAgentChatMessage,
  MerchantAgentChatSession,
} from "../../api/merchantAgentChatApi";

export interface AgentChatState {
  chatId: string;
  status: "OPEN" | "ENDED";
  messages: MerchantAgentChatMessage[];
  workerOnline: boolean;
  jobs: NonNullable<MerchantAgentChatSession["jobs"]>;
}
