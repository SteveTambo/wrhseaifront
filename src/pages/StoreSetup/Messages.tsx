import { useEffect, useRef, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { useSelector } from "react-redux";
import Button from "@mui/material/Button";
import ForumOutlinedIcon from "@mui/icons-material/ForumOutlined";
import ErrorOutlineOutlinedIcon from "@mui/icons-material/ErrorOutlineOutlined";
import PersonAddAltOutlinedIcon from "@mui/icons-material/PersonAddAltOutlined";
import { selectCurrentUser } from "../../redux/authSlice";
import ConfirmDialog from "../../components/ConfirmDialog/ConfirmDialog";
import { formatMessageTimestamp, MessagesSkeleton } from "./MessagePrimitives";
import MessageConversationList from "./MessageConversationList";
import MessageThread from "./MessageThread";
import ComposeBuyerDialog from "./ComposeBuyerDialog";
import useMessageActions from "./useMessageActions";
import useMessageConversationLoader from "./useMessageConversationLoader";
import useMessagePolling from "./useMessagePolling";
import type {
  Conversation,
  ConversationSummary,
  EntityId,
} from "./messageTypes";
import "./Messages.scss";

function MessagesHeader({
  isMerchantView,
  onCompose,
}: {
  isMerchantView: boolean;
  onCompose: () => void;
}) {
  return (
    <div className="merchantMessagesHeader">
      <div>
        <span className="merchantMessagesKicker">Merchant inbox</span>
        <h2>Messages</h2>
      </div>
      <div className="merchantMessagesHeaderActions">
        {isMerchantView && (
          <button
            type="button"
            className="merchantNewMessageBtn"
            onClick={onCompose}
            aria-label="Message a buyer"
            title="Message a buyer"
          >
            <PersonAddAltOutlinedIcon fontSize="inherit" /> New message
          </button>
        )}
        <ForumOutlinedIcon aria-hidden="true" />
      </div>
    </div>
  );
}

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

  if (loading && !hasLoaded) return <MessagesSkeleton />;

  return (
    <section className="merchantMessages merchantMessages--inbox">
      <MessagesHeader
        isMerchantView={isMerchantView}
        onCompose={() => setComposeOpen(true)}
      />
      {error && (
        <div className="merchantMessagesError" role="alert">
          <ErrorOutlineOutlinedIcon />
          <span>{error}</span>
          {(searchParams.has("storeId") || searchParams.has("username")) && (
            <Button
              size="small"
              color="inherit"
              onClick={() => {
                setError(null);
                handledRequestRef.current = null;
                setRequestRetry((value) => value + 1);
              }}
            >
              Retry opening conversation
            </Button>
          )}
        </div>
      )}
      <div className="merchantMessagesLayout">
        <MessageConversationList
          conversations={conversations}
          selected={selected}
          currentUser={currentUser}
          selectConversation={selectConversation}
          setPendingDelete={setPendingDelete}
          totalPages={totalPages}
          page={page}
          setPage={setPage}
        />
        <MessageThread
          opening={opening}
          selected={selected}
          currentUser={currentUser}
          loadEarlierMessages={loadEarlierMessages}
          formatMessageTimestamp={formatMessageTimestamp}
          sending={sending}
          messagesEndRef={messagesEndRef}
          handleSubmit={handleSubmit}
          draft={draft}
          setDraft={setDraft}
          draftsRef={draftsRef}
        />
      </div>
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete this conversation?"
        message="This removes the conversation and its messages for both participants. This cannot be undone."
        confirmLabel="Delete conversation"
        busy={deleting}
        onConfirm={handleDeleteConversation}
        onClose={() => setPendingDelete(null)}
      />
      {isMerchantView && composeOpen && (
        <ComposeBuyerDialog
          open={composeOpen}
          composing={composing}
          onClose={closeCompose}
          onSubmit={handleCompose}
          usernameRef={composeUsernameRef}
          username={composeUsername}
          setUsername={setComposeUsername}
          error={composeError}
        />
      )}{" "}
    </section>
  );
}

export default Messages;
