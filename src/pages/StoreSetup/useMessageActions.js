import {
  createMerchantConversationForUser,
  deleteMerchantConversation,
  fetchMerchantConversation,
  markMerchantConversationRead,
  sendMerchantMessage,
} from "../../api/merchantMessageApi";
import { markMerchantConversationSeen } from "../../lib/merchantNotifications";

/** @typedef {{ id: string|number, createdAt: string, [key: string]: any }} Message */
/** @typedef {{ id: string|number, [key: string]: any }} ConversationSummary */
/** @typedef {{ id: string|number, messages: Message[], hasOlderMessages?: boolean, [key: string]: any }} Conversation */
/** @typedef {(value: ConversationSummary[] | ((previous: ConversationSummary[]) => ConversationSummary[])) => void} ConversationListSetter */
/** @typedef {(value: Conversation | null | ((previous: Conversation | null) => Conversation | null)) => void} SelectedConversationSetter */
/** @typedef {(value: number | ((previous: number) => number)) => void} NumberSetter */
/** @typedef {{ pendingDelete: ConversationSummary|null, deleting: boolean, conversations: ConversationSummary[], selected: Conversation|null, page: number, currentUser: { id?: string }|null, setDeleting: (value: boolean) => void, setError: (value: string|null) => void, setConversations: ConversationListSetter, setTotalCount: NumberSetter, selectedIdRef: { current: string|number|null }, autoSelectOnPageLoadRef: { current: boolean }, selectionRequestRef: { current: number }, setSelected: SelectedConversationSetter, setDraft: (value: string) => void, draftsRef: { current: Map<string|number,string> }, pendingMessageIdsRef: { current: Map<string|number,{text:string,clientId:string}> }, setPendingDelete: (value: ConversationSummary|null) => void, setPage: NumberSetter, setListRefresh: NumberSetter, setOpening: (value: boolean) => void, composeUsername: string, composing: boolean, setComposeOpen: (value: boolean) => void, setComposeUsername: (value: string) => void, setComposeError: (value: string|null) => void, setComposing: (value: boolean) => void, sending: boolean, draft: string, setSending: (value: boolean) => void }} MessageActionOptions */
/** @param {MessageActionOptions} options */
export default function useMessageActions(options) {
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
      const deleteError = /** @type {any} */ (caught);
      options.setError(
        deleteError?.response?.data?.error?.message ||
          "Could not delete this conversation.",
      );
    } finally {
      options.setDeleting(false);
    }
  };

  /** @param {any} conversation */
  const selectConversation = async (conversation) => {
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
      await markMerchantConversationRead(conversation.id);
      markMerchantConversationSeen(conversation.id, options.currentUser?.id);
      options.setListRefresh((value) => value + 1);
    } catch (caught) {
      const loadError = /** @type {any} */ (caught);
      if (requestId === options.selectionRequestRef.current)
        options.setError(
          loadError?.response?.data?.error?.message ||
            "Could not open this conversation.",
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
                  (/** @type {Message} */ message) =>
                    !current.messages.some((item) => item.id === message.id),
                ),
                ...current.messages,
              ],
              hasOlderMessages: older.hasOlderMessages,
            }
          : current,
      );
    } catch (caught) {
      const loadError = /** @type {any} */ (caught);
      options.setError(
        loadError?.response?.data?.error?.message ||
          "Could not load earlier messages.",
      );
    }
  };

  const closeCompose = () => {
    if (options.composing) return;
    options.setComposeOpen(false);
    options.setComposeUsername("");
    options.setComposeError(null);
  };

  /** @param {import("react").FormEvent} event */
  const handleCompose = async (event) => {
    event.preventDefault();
    const username = options.composeUsername.trim();
    if (!username || options.composing) return;
    options.setComposing(true);
    options.setComposeError(null);
    try {
      const created = await createMerchantConversationForUser(username);
      options.selectionRequestRef.current += 1;
      options.selectedIdRef.current = created.id;
      options.autoSelectOnPageLoadRef.current = false;
      options.setSelected(created);
      await markMerchantConversationRead(created.id);
      markMerchantConversationSeen(created.id, options.currentUser?.id);
      options.setPage(1);
      options.setListRefresh((value) => value + 1);
      options.setComposeOpen(false);
      options.setComposeUsername("");
    } catch (caught) {
      const composeRequestError = /** @type {any} */ (caught);
      options.setComposeError(
        composeRequestError?.response?.data?.error?.message ||
          "Could not start a conversation with that user.",
      );
    } finally {
      options.setComposing(false);
    }
  };

  /** @param {import("react").FormEvent} event */
  const handleSubmit = async (event) => {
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
      options.setSelected((conversation) =>
        conversation?.id === conversationId
          ? { ...conversation, messages: [...conversation.messages, message] }
          : conversation,
      );
      options.setConversations((items) =>
        items.map((item) =>
          item.id === selected.id
            ? { ...item, lastMessage: message, updatedAt: message.createdAt }
            : item,
        ),
      );
      if (options.draftsRef.current.get(conversationId) === text) {
        options.draftsRef.current.delete(conversationId);
        if (options.selectedIdRef.current === conversationId)
          options.setDraft("");
      }
      options.setListRefresh((value) => value + 1);
    } catch (caught) {
      const sendError = /** @type {any} */ (caught);
      options.setError(
        sendError?.response?.data?.error?.message ||
          "Could not send your message.",
      );
    } finally {
      options.setSending(false);
    }
  };

  return {
    handleDeleteConversation,
    selectConversation,
    loadEarlierMessages,
    closeCompose,
    handleCompose,
    handleSubmit,
  };
}
