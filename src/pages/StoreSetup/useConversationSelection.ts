import {
  deleteMerchantConversation,
  fetchMerchantConversation,
} from "../../api/merchantMessageApi";
import i18n from "../../i18n";
import "../../i18n/lazy";
import { markConversationReadQuietly } from "./markConversationReadQuietly";
import { markMerchantConversationSeen } from "../../lib/merchantNotifications";
import { asApiError } from "../../lib/apiErrorMessage";
import type {
  ConversationSummary,
  Message,
  MessageActionOptions,
} from "./messageActionTypes";

export default function useConversationSelection(
  options: MessageActionOptions,
) {
  const handleDeleteConversation = async () => {
    const { pendingDelete, deleting, conversations, selected, page } = options;
    if (!pendingDelete || deleting) return;
    options.setDeleting(true);
    options.setError(null);
    try {
      await deleteMerchantConversation(pendingDelete.id);
      const remaining = conversations.filter(
        (item) => item.id !== pendingDelete.id,
      );
      options.setConversations(remaining);
      options.setTotalCount((count) => Math.max(0, count - 1));
      if (selected?.id === pendingDelete.id) {
        options.selectedIdRef.current = null;
        options.autoSelectOnPageLoadRef.current = true;
        options.selectionRequestRef.current += 1;
        options.setSelected(null);
        options.setDraft("");
      }
      options.draftsRef.current.delete(pendingDelete.id);
      options.pendingMessageIdsRef.current.delete(pendingDelete.id);
      options.setPendingDelete(null);
      if (remaining.length === 0 && page > 1)
        options.setPage((current) => current - 1);
      else options.setListRefresh((value) => value + 1);
    } catch (caught) {
      const deleteError = asApiError(caught);
      options.setError(
        deleteError?.response?.data?.error?.message ||
          i18n.t(
            "merchant.useConversationSelection.couldNotDeleteThisConversation",
          ),
      );
    } finally {
      options.setDeleting(false);
    }
  };

  const selectConversation = async (conversation: ConversationSummary) => {
    const requestId = ++options.selectionRequestRef.current;
    options.selectedIdRef.current = conversation.id;
    options.autoSelectOnPageLoadRef.current = false;
    options.setSelected(null);
    options.setDraft(options.draftsRef.current.get(conversation.id) || "");
    options.setError(null);
    options.setOpening(true);
    try {
      const opened = await fetchMerchantConversation(conversation.id);
      if (requestId !== options.selectionRequestRef.current) return;
      options.setSelected(opened);
      await markConversationReadQuietly(conversation.id);
      markMerchantConversationSeen(conversation.id, options.currentUser?.id);
      options.setListRefresh((value) => value + 1);
    } catch (caught) {
      const loadError = asApiError(caught);
      if (requestId === options.selectionRequestRef.current)
        options.setError(
          loadError?.response?.data?.error?.message ||
            i18n.t(
              "merchant.useConversationSelection.couldNotOpenThisConversation",
            ),
        );
    } finally {
      if (requestId === options.selectionRequestRef.current)
        options.setOpening(false);
    }
  };

  const loadEarlierMessages = async () => {
    const { selected } = options;
    if (!selected?.messages?.length) return;
    const conversationId = selected.id;
    try {
      const oldest = selected.messages[0];
      const older = await fetchMerchantConversation(conversationId, {
        before: oldest.createdAt,
        beforeId: oldest.id,
      });
      if (options.selectedIdRef.current !== conversationId) return;
      options.setSelected((current) =>
        current?.id === conversationId
          ? {
              ...current,
              messages: [
                ...older.messages.filter(
                  (message: Message) =>
                    !current.messages.some((item) => item.id === message.id),
                ),
                ...current.messages,
              ],
              hasOlderMessages: older.hasOlderMessages,
            }
          : current,
      );
    } catch (caught) {
      const loadError = asApiError(caught);
      options.setError(
        loadError?.response?.data?.error?.message ||
          i18n.t(
            "merchant.useConversationSelection.couldNotLoadEarlierMessages",
          ),
      );
    }
  };

  return { handleDeleteConversation, selectConversation, loadEarlierMessages };
}
