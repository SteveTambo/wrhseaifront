import type {
  Dispatch,
  FormEvent,
  KeyboardEvent,
  MutableRefObject,
  SetStateAction,
} from "react";
import { sendAssistantQuestion } from "./sendAssistantQuestion";
import type { AssistantMessage } from "./assistantSupportSession";
import type { useAssistantAgentChat } from "./useAssistantAgentChat";
import type { useAssistantSupport } from "./useAssistantSupport";

export function useAssistantSend({
  agent,
  support,
  isSending,
  messages,
  merchantMode,
  accountId,
  identityRef,
  requestGenerationRef,
  setMessages,
  setDraft,
  setError,
  setIsSending,
  setScannerOpen,
  draft,
}: {
  agent: ReturnType<typeof useAssistantAgentChat>;
  support: ReturnType<typeof useAssistantSupport>;
  isSending: boolean;
  messages: AssistantMessage[];
  merchantMode: boolean;
  accountId: string;
  identityRef: MutableRefObject<string>;
  requestGenerationRef: MutableRefObject<number>;
  setMessages: Dispatch<SetStateAction<AssistantMessage[]>>;
  setDraft: Dispatch<SetStateAction<string>>;
  setError: Dispatch<SetStateAction<string | null>>;
  setIsSending: Dispatch<SetStateAction<boolean>>;
  setScannerOpen: Dispatch<SetStateAction<boolean>>;
  draft: string;
}) {
  const sendText = (raw: string) => {
    if (agent.inAgent) {
      const text = raw.trim();
      if (!text || isSending) return;
      return agent.sendAgentText(text);
    }
    return sendAssistantQuestion({
      raw,
      isSending,
      inSupport: support.inSupport,
      sendSupportText: support.sendSupportText,
      messages,
      merchantMode,
      accountId,
      identityRef,
      requestGenerationRef,
      setMessages,
      setDraft,
      setError,
      setIsSending,
    });
  };

  const handleSend = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendText(draft);
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" && !event.shiftKey)
      handleSend(event as unknown as FormEvent<HTMLFormElement>);
  };
  const handleScanned = (value: string) => {
    setScannerOpen(false);
    const match = value.trim().match(/\/verify\/([^/?#\s]+)/);
    const code = match ? match[1] : value.trim();
    if (code) void sendText(`Has ticket ${code} been used?`);
  };
  const placeholder = support.support
    ? "Message support…"
    : support.composingSupport
      ? "Describe what you need help with…"
      : agent.agentChat
        ? "Message your agent…"
        : agent.composingAgent
          ? "Tell your local agent what to do…"
          : merchantMode
            ? "Ask about your store…"
            : "Ask a question…";

  return { handleSend, handleKeyDown, handleScanned, placeholder };
}
