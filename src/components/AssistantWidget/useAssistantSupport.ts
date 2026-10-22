import { useCallback, useEffect, useRef, useState } from "react";
import i18n from "../../i18n";
import type { Dispatch, MutableRefObject, SetStateAction } from "react";
import {
  fetchSupportAvailability,
  fetchSupportMessages,
} from "../../api/supportApi";
import type { SupportMessage } from "../../api/supportApi";
import {
  mergeSupportMessages,
  readSupportSession,
  writeSupportSession,
  type SupportChatState,
} from "./assistantSupportSession";
import { useSupportActions } from "./assistantSupportActions";

const SUPPORT_POLL_OPEN_MS = 2000;
const SUPPORT_POLL_CLOSED_MS = 5000;
const SUPPORT_POLL_HIDDEN_MS = 30000;
const AVAILABILITY_POLL_MS = 3000;

type SetState<T> = Dispatch<SetStateAction<T>>;
type AppendNotice = (notice: string) => void;

function getStatus(error: unknown) {
  return (error as { response?: { status?: number } })?.response?.status;
}

export function useSupportSession(accountId: string, onNotice: AppendNotice) {
  const [support, setSupport] = useState<SupportChatState | null>(() => {
    const saved = readSupportSession();
    const belongsToCurrentSession =
      saved?.accountId === accountId ||
      (!saved?.accountId && accountId === "guest");
    return saved && belongsToCurrentSession
      ? {
          chatId: saved.chatId,
          token: saved.token,
          status: "WAITING",
          messages: [],
        }
      : null;
  });
  const [composingSupport, setComposingSupport] = useState(false);
  const [supportAvailable, setSupportAvailable] = useState(false);
  const [confirmingEnd, setConfirmingEnd] = useState(false);
  const [hasUnread, setHasUnread] = useState(false);
  const lastSupportIdRef = useRef(0);
  const supportCursorChatRef = useRef(support?.chatId || null);
  const pendingSupportSendRef = useRef<{
    mode: "message" | "start";
    text: string;
    key: string;
  } | null>(null);

  const applySupportMessages = useCallback(
    (
      incoming: SupportMessage[],
      options: { advanceCursor?: boolean; chatId: string },
    ) => {
      if (!incoming.length) return;
      if (
        options.advanceCursor &&
        supportCursorChatRef.current === options.chatId
      ) {
        lastSupportIdRef.current = Math.max(
          lastSupportIdRef.current,
          ...incoming.map((message) => message.id),
        );
      }
      setSupport((previous) =>
        previous?.chatId === options.chatId
          ? {
              ...previous,
              messages: mergeSupportMessages(previous.messages, incoming),
            }
          : previous,
      );
    },
    [],
  );

  const endSupportLocally = useCallback(
    (notice?: string) => {
      writeSupportSession(null);
      lastSupportIdRef.current = 0;
      supportCursorChatRef.current = null;
      setSupport(null);
      setComposingSupport(false);
      setConfirmingEnd(false);
      if (notice) onNotice(notice);
    },
    [onNotice],
  );

  const resetForIdentity = useCallback(() => {
    writeSupportSession(null);
    pendingSupportSendRef.current = null;
    lastSupportIdRef.current = 0;
    supportCursorChatRef.current = null;
    setSupport(null);
    setComposingSupport(false);
    setSupportAvailable(false);
    setConfirmingEnd(false);
    setHasUnread(false);
  }, []);

  return {
    support,
    setSupport,
    composingSupport,
    setComposingSupport,
    supportAvailable,
    setSupportAvailable,
    confirmingEnd,
    setConfirmingEnd,
    hasUnread,
    setHasUnread,
    lastSupportIdRef,
    supportCursorChatRef,
    pendingSupportSendRef,
    applySupportMessages,
    endSupportLocally,
    resetForIdentity,
  };
}

export function useSupportAvailability(
  open: boolean,
  support: SupportChatState | null,
  setSupportAvailable: SetState<boolean>,
) {
  useEffect(() => {
    if (!open || support) return undefined;
    let cancelled = false;
    let inFlight = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const check = async () => {
      if (inFlight || document.hidden) return;
      clearTimeout(timer);
      inFlight = true;
      let available = false;
      try {
        available = await fetchSupportAvailability();
      } catch {
        // Unreachable or refused: treat as nobody available.
      }
      inFlight = false;
      if (cancelled) return;
      setSupportAvailable(available);
      if (!document.hidden) timer = setTimeout(check, AVAILABILITY_POLL_MS);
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
  }, [open, support, setSupportAvailable]);
}

function setSupportStatus(
  setSupport: SetState<SupportChatState | null>,
  chatId: string,
  status: "WAITING" | "ACTIVE",
) {
  setSupport((previous) =>
    previous?.chatId === chatId ? { ...previous, status } : previous,
  );
}

export function useSupportPolling(
  support: SupportChatState | null,
  setSupport: SetState<SupportChatState | null>,
  openRef: MutableRefObject<boolean>,
  applySupportMessages: (
    messages: SupportMessage[],
    options: { advanceCursor?: boolean; chatId: string },
  ) => void,
  endSupportLocally: (notice?: string) => void,
  lastSupportIdRef: MutableRefObject<number>,
  setHasUnread: SetState<boolean>,
) {
  const supportChatId = support?.chatId;
  const supportToken = support?.token;
  useEffect(() => {
    if (!supportChatId || !supportToken) return undefined;
    let cancelled = false;
    let inFlight = false;
    let refreshAfterFlight = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      if (inFlight) {
        refreshAfterFlight = true;
        return;
      }
      clearTimeout(timer);
      inFlight = true;
      try {
        const { chat, messages } = await fetchSupportMessages(
          supportChatId,
          supportToken,
          lastSupportIdRef.current,
        );
        if (cancelled) return;
        setSupportStatus(setSupport, supportChatId, chat.status);
        if (
          !openRef.current &&
          messages.some((message) => message.sender !== "USER")
        ) {
          setHasUnread(true);
        }
        applySupportMessages(messages, {
          advanceCursor: true,
          chatId: supportChatId,
        });
      } catch (error) {
        if (cancelled) return;
        if (getStatus(error) === 404) {
          endSupportLocally(
            i18n.t("ui.useAssistantSupport.supportClosedThisChatAnd"),
          );
          return;
        }
        // Other failures are transient; keep polling.
      }
      inFlight = false;
      if (cancelled) return;
      if (refreshAfterFlight) {
        refreshAfterFlight = false;
        void tick();
        return;
      }
      const delay = document.hidden
        ? SUPPORT_POLL_HIDDEN_MS
        : openRef.current
          ? SUPPORT_POLL_OPEN_MS
          : SUPPORT_POLL_CLOSED_MS;
      timer = setTimeout(tick, delay);
    };
    void tick();
    const onVisible = () => {
      if (!document.hidden) void tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [
    supportChatId,
    supportToken,
    setSupport,
    openRef,
    applySupportMessages,
    endSupportLocally,
    lastSupportIdRef,
    setHasUnread,
  ]);
}

export interface UseAssistantSupportOptions {
  accountId: string;
  identityRef: MutableRefObject<string>;
  requestGenerationRef: MutableRefObject<number>;
  open: boolean;
  openRef: MutableRefObject<boolean>;
  onNotice: AppendNotice;
  setIsSending: SetState<boolean>;
  setError: SetState<string | null>;
  setDraft: SetState<string>;
}

export function useAssistantSupport(options: UseAssistantSupportOptions) {
  const session = useSupportSession(options.accountId, options.onNotice);
  useSupportAvailability(
    options.open,
    session.support,
    session.setSupportAvailable,
  );
  useSupportPolling(
    session.support,
    session.setSupport,
    options.openRef,
    session.applySupportMessages,
    session.endSupportLocally,
    session.lastSupportIdRef,
    session.setHasUnread,
  );
  const actions = useSupportActions({
    support: session.support,
    accountId: options.accountId,
    identityRef: options.identityRef,
    requestGenerationRef: options.requestGenerationRef,
    pendingSupportSendRef: session.pendingSupportSendRef,
    applySupportMessages: session.applySupportMessages,
    endSupportLocally: session.endSupportLocally,
    setSupport: session.setSupport,
    setComposingSupport: session.setComposingSupport,
    setConfirmingEnd: session.setConfirmingEnd,
    setIsSending: options.setIsSending,
    setError: options.setError,
    setDraft: options.setDraft,
    lastSupportIdRef: session.lastSupportIdRef,
    supportCursorChatRef: session.supportCursorChatRef,
    confirmingEnd: session.confirmingEnd,
  });
  return {
    ...session,
    ...actions,
    inSupport: Boolean(session.support) || session.composingSupport,
  };
}
