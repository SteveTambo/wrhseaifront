import type { MutableRefObject } from "react";
import i18n from "../../i18n";
import {
  sendMerchantAgentChatMessage,
  startMerchantAgentChat,
  type MerchantAgentChatMessage,
} from "../../api/merchantAgentChatApi";
import type { AgentChatState } from "./agentChatTypes";

export async function sendMerchantAgentText({
  text,
  accountId,
  identityRef,
  requestGenerationRef,
  pendingSendRef,
  cursorChatRef,
  lastIdRef,
  agentChat,
  applyMessages,
  setAgentChat,
  setComposingAgent,
  setDraft,
  setError,
  setIsSending,
}: {
  text: string;
  accountId: string;
  identityRef: MutableRefObject<string>;
  requestGenerationRef: MutableRefObject<number>;
  pendingSendRef: MutableRefObject<{ text: string; key: string } | null>;
  cursorChatRef: MutableRefObject<string | null>;
  lastIdRef: MutableRefObject<number>;
  agentChat: AgentChatState | null;
  applyMessages: (incoming: MerchantAgentChatMessage[], chatId: string) => void;
  setAgentChat: (chat: AgentChatState) => void;
  setComposingAgent: (value: boolean) => void;
  setDraft: (value: string) => void;
  setError: (value: string | null) => void;
  setIsSending: (value: boolean) => void;
}) {
  const generation = requestGenerationRef.current;
  const sendAccountId = accountId;
  if (!pendingSendRef.current || pendingSendRef.current.text !== text) {
    pendingSendRef.current = { text, key: crypto.randomUUID() };
  }
  const { key } = pendingSendRef.current;
  setDraft("");
  setError(null);
  setIsSending(true);
  try {
    let chatId = agentChat?.chatId;
    if (!chatId) {
      const started = await startMerchantAgentChat();
      if (
        generation !== requestGenerationRef.current ||
        sendAccountId !== identityRef.current
      )
        return;
      cursorChatRef.current = started.chat.id;
      lastIdRef.current = 0;
      setAgentChat({
        chatId: started.chat.id,
        status: started.chat.status,
        messages: started.messages,
        workerOnline: started.workerOnline,
        jobs: started.jobs || [],
      });
      applyMessages(started.messages, started.chat.id);
      chatId = started.chat.id;
    }
    const message = await sendMerchantAgentChatMessage(chatId, text, key);
    if (
      generation !== requestGenerationRef.current ||
      sendAccountId !== identityRef.current
    )
      return;
    applyMessages([message], chatId);
    pendingSendRef.current = null;
    setComposingAgent(false);
  } catch (error) {
    if (
      generation !== requestGenerationRef.current ||
      sendAccountId !== identityRef.current
    )
      return;
    setDraft(text);
    setError(
      (error as { response?: { data?: { message?: string } } })?.response?.data
        ?.message || i18n.t("ui.useAssistantAgentChat.couldNotReachYourAgent"),
    );
  } finally {
    if (
      generation === requestGenerationRef.current &&
      sendAccountId === identityRef.current
    )
      setIsSending(false);
  }
}
