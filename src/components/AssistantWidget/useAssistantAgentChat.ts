import { useCallback, useRef, useState } from "react";
import type { Dispatch, MutableRefObject, SetStateAction } from "react";
import i18n from "../../i18n";
import {
  endMerchantAgentChat,
  type MerchantAgentChatMessage,
  type MerchantAgentChatPresence,
} from "../../api/merchantAgentChatApi";
import {
  useAgentMessagePoll,
  useAgentPresencePoll,
} from "./useAgentChatPolling";
import type { AgentChatState } from "./agentChatTypes";
import { sendMerchantAgentText } from "./sendMerchantAgentText";

export type { AgentChatState } from "./agentChatTypes";

type SetState<T> = Dispatch<SetStateAction<T>>;
type AppendNotice = (notice: string) => void;

function mergeMessages(
  current: MerchantAgentChatMessage[],
  incoming: MerchantAgentChatMessage[],
) {
  const byId = new Map(current.map((message) => [message.id, message]));
  for (const message of incoming) byId.set(message.id, message);
  return [...byId.values()].sort((a, b) => a.id - b.id);
}

function applyIncomingMessages(
  incoming: MerchantAgentChatMessage[],
  chatId: string,
  cursorChatRef: MutableRefObject<string | null>,
  lastIdRef: MutableRefObject<number>,
  setAgentChat: SetState<AgentChatState | null>,
) {
  if (!incoming.length) return;
  if (cursorChatRef.current === chatId) {
    lastIdRef.current = Math.max(
      lastIdRef.current,
      ...incoming.map((message) => message.id),
    );
  }
  setAgentChat((previous) =>
    previous?.chatId === chatId
      ? { ...previous, messages: mergeMessages(previous.messages, incoming) }
      : previous,
  );
}

export function useAssistantAgentChat({
  accountId,
  identityRef,
  requestGenerationRef,
  open,
  openRef,
  merchantMode,
  inSupport,
  onNotice,
  setIsSending,
  setError,
  setDraft,
}: {
  accountId: string;
  identityRef: MutableRefObject<string>;
  requestGenerationRef: MutableRefObject<number>;
  open: boolean;
  openRef: MutableRefObject<boolean>;
  merchantMode: boolean;
  inSupport: boolean;
  onNotice: AppendNotice;
  setIsSending: SetState<boolean>;
  setError: SetState<string | null>;
  setDraft: SetState<string>;
}) {
  const [agentChat, setAgentChat] = useState<AgentChatState | null>(null);
  const [composingAgent, setComposingAgent] = useState(false);
  const [presence, setPresence] = useState<MerchantAgentChatPresence | null>(
    null,
  );
  const [confirmingEnd, setConfirmingEnd] = useState(false);
  const lastIdRef = useRef(0);
  const cursorChatRef = useRef<string | null>(null);
  const pendingSendRef = useRef<{ text: string; key: string } | null>(null);

  const applyMessages = useCallback(
    (incoming: MerchantAgentChatMessage[], chatId: string) =>
      applyIncomingMessages(
        incoming,
        chatId,
        cursorChatRef,
        lastIdRef,
        setAgentChat,
      ),
    [],
  );

  const endLocally = useCallback(
    (notice?: string) => {
      lastIdRef.current = 0;
      cursorChatRef.current = null;
      pendingSendRef.current = null;
      setAgentChat(null);
      setComposingAgent(false);
      setConfirmingEnd(false);
      if (notice) onNotice(notice);
    },
    [onNotice],
  );

  const resetForIdentity = useCallback(() => {
    lastIdRef.current = 0;
    cursorChatRef.current = null;
    pendingSendRef.current = null;
    setAgentChat(null);
    setComposingAgent(false);
    setConfirmingEnd(false);
    setPresence(null);
  }, []);

  useAgentPresencePoll({
    open,
    merchantMode,
    inSupport,
    agentChat,
    setPresence,
  });
  useAgentMessagePoll({
    chatId: agentChat?.chatId,
    applyMessages,
    endLocally,
    openRef,
    lastIdRef,
    setAgentChat,
  });

  const sendAgentText = useCallback(
    async (text: string) =>
      sendMerchantAgentText({
        text,
        accountId,
        identityRef,
        requestGenerationRef,
        pendingSendRef,
        cursorChatRef,
        lastIdRef,
        agentChat,
        applyMessages,
        setAgentChat: (chat) => setAgentChat(chat),
        setComposingAgent,
        setDraft,
        setError,
        setIsSending,
      }),
    [
      accountId,
      agentChat,
      applyMessages,
      identityRef,
      requestGenerationRef,
      setDraft,
      setError,
      setIsSending,
    ],
  );

  const handleEndChat = useCallback(async () => {
    if (!agentChat) {
      setComposingAgent(false);
      return;
    }
    if (!confirmingEnd) {
      setConfirmingEnd(true);
      return;
    }
    setIsSending(true);
    try {
      await endMerchantAgentChat(agentChat.chatId);
      endLocally(i18n.t("ui.useAssistantAgentChat.thisChatHasEnded"));
    } catch {
      setError(i18n.t("ui.useAssistantAgentChat.couldNotEndTheChat"));
    } finally {
      setIsSending(false);
    }
  }, [agentChat, confirmingEnd, endLocally, setError, setIsSending]);

  const showEntry = Boolean(
    merchantMode &&
    !inSupport &&
    !agentChat &&
    !composingAgent &&
    presence?.enabled &&
    presence.eligible,
  );

  return {
    agentChat,
    composingAgent,
    setComposingAgent,
    presence,
    confirmingEnd,
    inAgent: Boolean(agentChat || composingAgent),
    showEntry,
    sendAgentText,
    handleEndChat,
    resetForIdentity,
  };
}
