import { useEffect, useRef, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { selectCurrentUser } from "../../redux/authSlice";
import MessagesView from "./MessagesView";
import useMessageActions from "./useMessageActions";
import useMessageConversationLoader from "./useMessageConversationLoader";
import useMessagePolling from "./useMessagePolling";
import type {
  Conversation,
  ConversationSummary,
  EntityId,
} from "./messageTypes";
import "./Messages.scss";

function Messages() {
  const PAGE_SIZE = 10;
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
  // The ?storeId= or ?username= request already acted on. The load effect
  // reruns on every page change, and acting on the request each time called
  // the create endpoint again and prepended the conversation a second time.
  const handledRequestRef = useRef<string | null>(null);

  const {
    handleDeleteConversation,
    selectConversation,
    loadEarlierMessages,
    closeCompose,
    handleCompose,
    handleSubmit,
  } = useMessageActions({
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

  useEffect(() => {
    if (composeOpen) composeUsernameRef.current?.focus();
  }, [composeOpen]);

  useMessageConversationLoader({
    page,
    pageSize: PAGE_SIZE,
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
  });

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  useMessagePolling({
    selected,
    userId: currentUser?.id,
    selectedIdRef,
    setSelected,
    setListRefresh,
  });

  useEffect(() => {
    if (typeof messagesEndRef.current?.scrollIntoView === "function") {
      messagesEndRef.current.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }
  }, [selected?.id, selected?.messages?.length, sending]);

  return (
    <MessagesView
      isLoading={loading && !hasLoaded}
      isMerchantView={isMerchantView}
      onCompose={() => setComposeOpen(true)}
      error={error}
      canRetryOpening={
        searchParams.has("storeId") || searchParams.has("username")
      }
      onRetryOpening={() => {
        setError(null);
        handledRequestRef.current = null;
        setRequestRetry((value) => value + 1);
      }}
      conversations={conversations}
      selected={selected}
      currentUser={currentUser}
      selectConversation={selectConversation}
      setPendingDelete={setPendingDelete}
      totalPages={totalPages}
      page={page}
      setPage={setPage}
      opening={opening}
      loadEarlierMessages={loadEarlierMessages}
      sending={sending}
      messagesEndRef={messagesEndRef}
      handleSubmit={handleSubmit}
      draft={draft}
      setDraft={setDraft}
      draftsRef={draftsRef}
      pendingDelete={pendingDelete}
      deleting={deleting}
      handleDeleteConversation={handleDeleteConversation}
      closeDelete={() => setPendingDelete(null)}
      composeProps={
        isMerchantView && composeOpen
          ? {
              open: composeOpen,
              composing,
              onClose: closeCompose,
              onSubmit: handleCompose,
              usernameRef: composeUsernameRef,
              username: composeUsername,
              setUsername: setComposeUsername,
              error: composeError,
            }
          : null
      }
    />
  );
}

export default Messages;
