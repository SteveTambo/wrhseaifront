import type { Dispatch, MutableRefObject, SetStateAction } from "react";
import i18n from "../../i18n";
import type { SupportMessage } from "../../api/supportApi";
import {
  endSupportChat,
  newSupportToken,
  sendSupportMessage,
  startSupportChat,
} from "../../api/supportApi";
import {
  writeSupportSession,
  type SupportChatState,
} from "./assistantSupportSession";

type SetState<T> = Dispatch<SetStateAction<T>>;

interface SupportActionOptions {
  support: SupportChatState | null;
  accountId: string;
  identityRef: MutableRefObject<string>;
  requestGenerationRef: MutableRefObject<number>;
  pendingSupportSendRef: MutableRefObject<{
    mode: "message" | "start";
    text: string;
    key: string;
  } | null>;
  applySupportMessages: (
    messages: SupportMessage[],
    options: { advanceCursor?: boolean; chatId: string },
  ) => void;
  endSupportLocally: (notice?: string) => void;
  setSupport: SetState<SupportChatState | null>;
  setComposingSupport: SetState<boolean>;
  setConfirmingEnd: SetState<boolean>;
  setIsSending: SetState<boolean>;
  setError: SetState<string | null>;
  setDraft: SetState<string>;
  lastSupportIdRef: MutableRefObject<number>;
  supportCursorChatRef: MutableRefObject<string | null>;
  confirmingEnd: boolean;
}

function getStatus(error: unknown) {
  return (error as { response?: { status?: number } })?.response?.status;
}

async function sendSupportText(options: SupportActionOptions, text: string) {
  const {
    support,
    accountId,
    identityRef,
    requestGenerationRef,
    pendingSupportSendRef,
    applySupportMessages,
    endSupportLocally,
    setSupport,
    setComposingSupport,
    setIsSending,
    setError,
    setDraft,
    lastSupportIdRef,
    supportCursorChatRef,
  } = options;
  const generation = requestGenerationRef.current;
  const mode = support ? "message" : "start";
  let pending = pendingSupportSendRef.current;
  if (pending?.mode !== mode || pending?.text !== text) {
    pending = {
      mode,
      text,
      key: mode === "start" ? newSupportToken() : crypto.randomUUID(),
    };
    pendingSupportSendRef.current = pending;
  }
  const { key } = pending;
  setDraft("");
  setError(null);
  setIsSending(true);
  try {
    if (!support) {
      const { chat, token, messages } = await startSupportChat(text, key);
      if (
        generation !== requestGenerationRef.current ||
        accountId !== identityRef.current
      )
        return;
      writeSupportSession({ chatId: chat.id, token, accountId });
      lastSupportIdRef.current = 0;
      supportCursorChatRef.current = chat.id;
      setSupport({ chatId: chat.id, token, status: chat.status, messages: [] });
      applySupportMessages(messages, { advanceCursor: true, chatId: chat.id });
      setComposingSupport(false);
    } else {
      const sent = await sendSupportMessage(
        support.chatId,
        support.token,
        text,
        key,
      );
      if (
        generation !== requestGenerationRef.current ||
        accountId !== identityRef.current
      )
        return;
      applySupportMessages([sent], { chatId: support.chatId });
    }
    pendingSupportSendRef.current = null;
  } catch (error) {
    if (
      generation !== requestGenerationRef.current ||
      accountId !== identityRef.current
    )
      return;
    if (support && getStatus(error) === 404) {
      pendingSupportSendRef.current = null;
      endSupportLocally(
        i18n.t("ui.assistantSupportActions.thisChatHasEndedAnd"),
      );
      return;
    }
    setDraft(text);
    const message = (error as { response?: { data?: { message?: string } } })
      ?.response?.data?.message;
    setError(
      message || i18n.t("ui.assistantSupportActions.couldnTReachSupportTry"),
    );
  } finally {
    if (
      generation === requestGenerationRef.current &&
      accountId === identityRef.current
    )
      setIsSending(false);
  }
}

async function endSupportChatFromUi(options: SupportActionOptions) {
  const {
    support,
    setConfirmingEnd,
    setIsSending,
    setError,
    endSupportLocally,
  } = options;
  if (!support) return;
  if (!options.confirmingEnd) {
    setConfirmingEnd(true);
    return;
  }
  setIsSending(true);
  setError(null);
  try {
    await endSupportChat(support.chatId, support.token);
    endSupportLocally("Chat ended. The conversation has been deleted.");
  } catch (error) {
    if (getStatus(error) === 404) {
      endSupportLocally("Chat ended. The conversation has been deleted.");
    } else {
      setConfirmingEnd(false);
      setError(i18n.t("ui.assistantSupportActions.couldnTEndTheChat"));
    }
  } finally {
    setIsSending(false);
  }
}

export function useSupportActions(options: SupportActionOptions) {
  return {
    sendSupportText: (text: string) => sendSupportText(options, text),
    handleEndChat: () => endSupportChatFromUi(options),
  };
}
