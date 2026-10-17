import { useRef, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { selectCurrentUser } from "../../redux/authSlice";
import MessagesView from "./MessagesView";
import useMessageActions from "./useMessageActions";
import useMessagesPageEffects from "./useMessagesPageEffects";
import type {
  Conversation,
  ConversationSummary,
  EntityId,
} from "./messageTypes";
import {
  getMessageOpeningRetryProps,
  getMessagesComposeProps,
  MESSAGE_PAGE_SIZE,
} from "./messagesComposeProps";
import "./Messages.scss";

function Messages() {
  const location = useLocation();
  // Merchants can start a conversation by username; buyers message a store
  // through /messages with a storeId.
  const isMerchantView = location.pathname.startsWith("/account/store");
  const [searchParams] = useSearchParams();
  const currentUser = useSelector(selectCurrentUser);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [selected, setSelected] = useState<Conversation | null>(null);
  const [draft, setDraft] = useState("");
  const draftsRef = useRef(new Map<EntityId, string>());
  const pendingMessageIdsRef = useRef(
    new Map<EntityId, { text: string; clientId: string }>(),
  );
  const selectedIdRef = useRef<EntityId | null>(null);
  const selectionRequestRef = useRef(0);
  const listRequestRef = useRef(0);
  const autoSelectOnPageLoadRef = useRef(true);
  const [listRefresh, setListRefresh] = useState(0);
  const [requestRetry, setRequestRetry] = useState(0);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [sending, setSending] = useState(false);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] =
    useState<ConversationSummary | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeUsername, setComposeUsername] = useState("");
  const [composing, setComposing] = useState(false);
  const [composeError, setComposeError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const composeUsernameRef = useRef<HTMLInputElement>(null);
  // Prevent repeated create requests when query-string setup reloads the list.
  const handledRequestRef = useRef<string | null>(null);

  const actions = useMessageActions({
    pendingDelete,
    deleting,
    conversations,
    selected,
    page,
    currentUser,
    setDeleting,
    setError,
    setConversations,
    setTotalCount,
    selectedIdRef,
    autoSelectOnPageLoadRef,
    selectionRequestRef,
    setSelected,
    setDraft,
    draftsRef,
    pendingMessageIdsRef,
    setPendingDelete,
    setPage,
    setListRefresh,
    setOpening,
    composeUsername,
    composing,
    setComposing,
    setComposeOpen,
    setComposeUsername,
    setComposeError,
    sending,
    draft,
    setSending,
  });

  const retryProps = getMessageOpeningRetryProps({
    searchParams,
    setError,
    handledRequestRef,
    setRequestRetry,
  });
  useMessagesPageEffects({
    composeOpen,
    composeUsernameRef,
    messagesEndRef,
    selected,
    sending,
    userId: currentUser?.id,
    loader: {
      page,
      pageSize: MESSAGE_PAGE_SIZE,
      searchParams,
      userId: currentUser?.id,
      listRefresh,
      requestRetry,
      setLoading,
      setHasLoaded,
      setOpening,
      setError,
      setConversations,
      setTotalCount,
      setSelected,
      setDraft,
      setPage,
      selectedIdRef,
      selectionRequestRef,
      autoSelectOnPageLoadRef,
      listRequestRef,
      handledRequestRef,
      draftsRef,
    },
    selectedIdRef,
    setSelected,
    setListRefresh,
  });

  return (
    <MessagesView
      isLoading={loading && !hasLoaded}
      isMerchantView={isMerchantView}
      onCompose={() => setComposeOpen(true)}
      error={error}
      {...retryProps}
      conversations={conversations}
      selected={selected}
      currentUser={currentUser}
      selectConversation={actions.selectConversation}
      setPendingDelete={setPendingDelete}
      totalPages={Math.max(1, Math.ceil(totalCount / MESSAGE_PAGE_SIZE))}
      page={page}
      setPage={setPage}
      opening={opening}
      loadEarlierMessages={actions.loadEarlierMessages}
      sending={sending}
      messagesEndRef={messagesEndRef}
      handleSubmit={actions.handleSubmit}
      draft={draft}
      setDraft={setDraft}
      draftsRef={draftsRef}
      pendingDelete={pendingDelete}
      deleting={deleting}
      handleDeleteConversation={actions.handleDeleteConversation}
      closeDelete={() => setPendingDelete(null)}
      composeProps={getMessagesComposeProps({
        isMerchantView,
        composeOpen,
        composing,
        onClose: actions.closeCompose,
        onSubmit: actions.handleCompose,
        usernameRef: composeUsernameRef,
        username: composeUsername,
        setUsername: setComposeUsername,
        error: composeError,
      })}
    />
  );
}

export default Messages;
