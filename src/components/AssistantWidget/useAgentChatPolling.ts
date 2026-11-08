import { useEffect, type MutableRefObject, type RefObject } from "react";
import i18n from "../../i18n";
import {
  fetchMerchantAgentChatMessages,
  fetchMerchantAgentChatPresence,
  type MerchantAgentChatPresence,
} from "../../api/merchantAgentChatApi";
import type { AgentChatState } from "./agentChatTypes";

const PRESENCE_POLL_MS = 3000;
const POLL_OPEN_MS = 2000;
const POLL_CLOSED_MS = 5000;
const POLL_HIDDEN_MS = 30000;

function getStatus(error: unknown) {
  return (error as { response?: { status?: number } })?.response?.status;
}

export function useAgentPresencePoll({
  open,
  merchantMode,
  inSupport,
  agentChat,
  setPresence,
}: {
  open: boolean;
  merchantMode: boolean;
  inSupport: boolean;
  agentChat: AgentChatState | null;
  setPresence: (presence: MerchantAgentChatPresence | null) => void;
}) {
  useEffect(() => {
    if (!open || !merchantMode || inSupport || agentChat) return undefined;
    let cancelled = false;
    let inFlight = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const check = async () => {
      if (inFlight || document.hidden) return;
      clearTimeout(timer);
      inFlight = true;
      try {
        const next = await fetchMerchantAgentChatPresence();
        if (!cancelled) setPresence(next);
      } catch {
        if (!cancelled) setPresence(null);
      }
      inFlight = false;
      if (!cancelled && !document.hidden)
        timer = setTimeout(check, PRESENCE_POLL_MS);
    };
    void check();
    const onVisible = () => {
      if (!document.hidden) void check();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [open, merchantMode, inSupport, agentChat, setPresence]);
}

export function useAgentMessagePoll({
  chatId,
  applyMessages,
  endLocally,
  openRef,
  lastIdRef,
  setAgentChat,
}: {
  chatId?: string;
  applyMessages: (
    incoming: import("../../api/merchantAgentChatApi").MerchantAgentChatMessage[],
    chatId: string,
  ) => void;
  endLocally: (notice?: string) => void;
  openRef: RefObject<boolean> | MutableRefObject<boolean>;
  lastIdRef: MutableRefObject<number>;
  setAgentChat: (
    update: (previous: AgentChatState | null) => AgentChatState | null,
  ) => void;
}) {
  useEffect(() => {
    if (!chatId) return undefined;
    let cancelled = false;
    let inFlight = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      if (inFlight) return;
      clearTimeout(timer);
      inFlight = true;
      try {
        const next = await fetchMerchantAgentChatMessages(
          chatId,
          lastIdRef.current,
        );
        if (cancelled) return;
        setAgentChat((previous) =>
          previous?.chatId === chatId
            ? {
                ...previous,
                status: next.chat.status,
                workerOnline: next.workerOnline,
                jobs: next.jobs || previous.jobs,
              }
            : previous,
        );
        applyMessages(next.messages, chatId);
      } catch (error) {
        if (getStatus(error) === 404) {
          endLocally(i18n.t("ui.useAssistantAgentChat.thisChatHasEnded"));
        }
      }
      inFlight = false;
      if (cancelled) return;
      const delay = document.hidden
        ? POLL_HIDDEN_MS
        : openRef.current
          ? POLL_OPEN_MS
          : POLL_CLOSED_MS;
      timer = setTimeout(tick, delay);
    };
    void tick();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [chatId, applyMessages, endLocally, openRef, lastIdRef, setAgentChat]);
}
