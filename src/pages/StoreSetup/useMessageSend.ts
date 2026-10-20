import { sendMerchantMessage } from "../../api/merchantMessageApi";
import i18n from "../../i18n";
import "../../i18n/lazy";
import { asApiError } from "../../lib/apiErrorMessage";
import type { MessageActionOptions } from "./messageActionTypes";

export default function useMessageSend(options: MessageActionOptions) {
  /** @param {import("react").FormEvent} event */
  const handleSubmit = async (event: import("react").FormEvent) => {
    event.preventDefault();
    const { selected, draft, sending } = options;
    if (!selected || !draft.trim() || sending) return;
    const conversationId = selected.id;
    const text = draft.trim();
    const pending = options.pendingMessageIdsRef.current.get(conversationId);
    const clientId =
      pending?.text === text ? pending.clientId : crypto.randomUUID();
    options.pendingMessageIdsRef.current.set(conversationId, {
      text,
      clientId,
    });
    options.setSending(true);
    options.setError(null);
    try {
      const message = await sendMerchantMessage(conversationId, text, clientId);
      if (
        options.pendingMessageIdsRef.current.get(conversationId)?.clientId ===
        clientId
      )
        options.pendingMessageIdsRef.current.delete(conversationId);
      options.setSelected((conversation) => {
        if (conversation?.id !== conversationId) return conversation;
        if (
          conversation.messages.some((existing) => existing.id === message.id)
        )
          return conversation;
        return {
          ...conversation,
          messages: [...conversation.messages, message],
        };
      });
      options.setConversations((items) =>
        items.map((item) =>
          item.id === selected.id
            ? { ...item, lastMessage: message, updatedAt: message.createdAt }
            : item,
        ),
      );
      if (options.draftsRef.current.get(conversationId) === draft) {
        options.draftsRef.current.delete(conversationId);
        if (options.selectedIdRef.current === conversationId)
          options.setDraft("");
      }
      options.setListRefresh((value) => value + 1);
    } catch (caught) {
      const sendError = asApiError(caught);
      options.setError(
        sendError?.response?.data?.error?.message ||
          i18n.t("merchant.useMessageSend.couldNotSendYourMessage"),
      );
    } finally {
      options.setSending(false);
    }
  };

  return { handleSubmit };
}
