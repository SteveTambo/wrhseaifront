// @ts-nocheck
import React, { useEffect, useRef, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { useSelector } from "react-redux";
import Button from "@mui/material/Button";
import ForumOutlinedIcon from "@mui/icons-material/ForumOutlined";
import SendOutlinedIcon from "@mui/icons-material/SendOutlined";
import ErrorOutlineOutlinedIcon from "@mui/icons-material/ErrorOutlineOutlined";
import MarkChatUnreadOutlinedIcon from "@mui/icons-material/MarkChatUnreadOutlined";
import DeleteOutlineOutlinedIcon from "@mui/icons-material/DeleteOutlineOutlined";
import PersonAddAltOutlinedIcon from "@mui/icons-material/PersonAddAltOutlined";
import {
  createMerchantConversation,
  createMerchantConversationForUser,
  fetchMerchantConversation,
  fetchMerchantConversations,
  deleteMerchantConversation,
  markMerchantConversationRead,
  sendMerchantMessage,
} from "../../api/merchantMessageApi";
import { selectCurrentUser } from "../../redux/authSlice";
import { markMerchantConversationSeen } from "../../lib/merchantNotifications";
import ConfirmDialog from "../../components/ConfirmDialog/ConfirmDialog";
import SharedDialog from "../../components/SharedDialog/SharedDialog";
import { cloudinaryUrl } from "../../lib/cloudinaryImage";
import "./Messages.scss";

function StoreAvatar({ store, size = 40, className = "" }) {
  const imageUrl = store?.logoUrl ? cloudinaryUrl(store.logoUrl, size * 2) : "";

  if (imageUrl) {
    return (
      <img
        className={`merchantStoreAvatar ${className}`.trim()}
        src={imageUrl}
        alt={store?.name || "Store"}
        width={size}
        height={size}
        loading="lazy"
      />
    );
  }

  const fallback = (store?.name || "S").trim().charAt(0).toUpperCase() || "S";
  const avatarSizeClass = [36, 38].includes(size)
    ? `merchantStoreAvatar--size-${size}`
    : "";
  return (
    <span
      className={`merchantStoreAvatar merchantStoreAvatar--fallback ${avatarSizeClass} ${className}`.trim()}
      aria-label={store?.name || "Store"}
      title={store?.name || "Store"}
    >
      {fallback}
    </span>
  );
}

// Building a formatter is costly, so make it once rather than per message.
const TIME_FORMAT = new Intl.DateTimeFormat(undefined, {
  hour: "numeric",
  minute: "2-digit",
});

function formatMessageTimestamp(value) {
  if (!value) return "";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  return TIME_FORMAT.format(date);
}

function MessageGraphic() {
  return (
    <div className="merchantMessagesGraphic" aria-hidden="true">
      <span className="merchantMessagesGraphicBack" />
      <MarkChatUnreadOutlinedIcon />
    </div>
  );
}

function MessagesSkeleton() {
  return (
    <section
      className="merchantMessages merchantMessages--inbox"
      aria-label="Loading messages"
    >
      <div className="merchantMessagesHeader">
        <div>
          <span className="merchantSkeletonLine merchantSkeletonLine--kicker" />
          <span className="merchantSkeletonLine merchantSkeletonLine--title" />
        </div>
        <span className="merchantSkeletonIcon" />
      </div>
      <div className="merchantMessagesLayout merchantMessagesLayout--skeleton">
        <div className="merchantConversationList">
          {[1, 2, 3].map((item) => (
            <div className="merchantConversationSkeleton" key={item}>
              <span />
              <span />
            </div>
          ))}
        </div>
        <div className="merchantConversationPanel merchantConversationPanel--skeleton">
          <span className="merchantSkeletonLine merchantSkeletonLine--conversationTitle" />
          <div className="merchantSkeletonBubbles">
            <span />
            <span />
            <span />
          </div>
          <span className="merchantSkeletonComposer" />
        </div>
      </div>
    </section>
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
  const [conversations, setConversations] = useState([]);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [selected, setSelected] = useState(null);
  const [draft, setDraft] = useState("");
  const draftsRef = useRef(new Map());
  const pendingMessageIdsRef = useRef(new Map());
  const selectedIdRef = useRef(null);
  const selectionRequestRef = useRef(0);
  const listRequestRef = useRef(0);
  const autoSelectOnPageLoadRef = useRef(true);
  const [listRefresh, setListRefresh] = useState(0);
  const [requestRetry, setRequestRetry] = useState(0);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [sending, setSending] = useState(false);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeUsername, setComposeUsername] = useState("");
  const [composing, setComposing] = useState(false);
  const [composeError, setComposeError] = useState(null);
  const messagesEndRef = useRef(null);
  const composeUsernameRef = useRef(null);
  // The ?storeId= or ?username= request already acted on. The load effect
  // reruns on every page change, and acting on the request each time called
  // the create endpoint again and prepended the conversation a second time.
  const handledRequestRef = useRef(null);

  useEffect(() => {
    if (composeOpen) composeUsernameRef.current?.focus();
  }, [composeOpen]);

  useEffect(() => {
    let cancelled = false;
    const listRequestId = ++listRequestRef.current;
    setLoading(true);
    fetchMerchantConversations({ page, pageSize: PAGE_SIZE })
      .then(async ({ conversations: items = [], totalCount: total = 0 }) => {
        if (cancelled || listRequestId !== listRequestRef.current) return;
        setConversations(items);
        setTotalCount(total);
        const storeParam = searchParams.get("storeId");
        const usernameParam = searchParams.get("username");
        const hasRequest = Boolean(storeParam || usernameParam);
        const requestKey = `${currentUser?.id || ""}|${storeParam || ""}|${usernameParam || ""}`;
        const isNewRequest =
          hasRequest && handledRequestRef.current !== requestKey;
        if (isNewRequest) {
          // Record before async create/open work: setting page or refreshing
          // the list can rerun this effect before the first request settles.
          handledRequestRef.current = requestKey;
        }
        const requestedStoreId = isNewRequest ? Number(storeParam) : 0;
        const requestedUsername = isNewRequest ? usernameParam : null;
        const requested = items.find(
          (item) => String(item.store.id) === String(requestedStoreId),
        );
        const requestedByUsername =
          requestedUsername &&
          items.find((item) => item.buyer?.username === requestedUsername);
        if (requested) {
          setOpening(true);
          const requestId = ++selectionRequestRef.current;
          const opened = await fetchMerchantConversation(requested.id);
          if (!cancelled && requestId === selectionRequestRef.current) {
            selectedIdRef.current = requested.id;
            autoSelectOnPageLoadRef.current = false;
            setSelected(opened);
            setDraft(draftsRef.current.get(requested.id) || "");
            await markMerchantConversationRead(requested.id);
            markMerchantConversationSeen(requested.id, currentUser?.id);
          }
        } else if (requestedUsername && requestedByUsername) {
          setOpening(true);
          const requestId = ++selectionRequestRef.current;
          const opened = await fetchMerchantConversation(
            requestedByUsername.id,
          );
          if (!cancelled && requestId === selectionRequestRef.current) {
            selectedIdRef.current = requestedByUsername.id;
            autoSelectOnPageLoadRef.current = false;
            setSelected(opened);
            setDraft(draftsRef.current.get(requestedByUsername.id) || "");
            await markMerchantConversationRead(requestedByUsername.id);
            markMerchantConversationSeen(
              requestedByUsername.id,
              currentUser?.id,
            );
          }
        } else if (requestedStoreId > 0) {
          setOpening(true);
          const requestId = ++selectionRequestRef.current;
          const created = await createMerchantConversation(requestedStoreId);
          if (cancelled || requestId !== selectionRequestRef.current) return;
          selectedIdRef.current = created.id;
          autoSelectOnPageLoadRef.current = false;
          setSelected(created);
          await markMerchantConversationRead(created.id);
          markMerchantConversationSeen(created.id, currentUser?.id);
          const refreshed = await fetchMerchantConversations({
            page: 1,
            pageSize: PAGE_SIZE,
          });
          if (!cancelled) {
            setPage(1);
            setConversations(refreshed.conversations || []);
            setTotalCount(refreshed.totalCount || 0);
          }
        } else if (requestedUsername) {
          setOpening(true);
          const requestId = ++selectionRequestRef.current;
          const created =
            await createMerchantConversationForUser(requestedUsername);
          if (cancelled || requestId !== selectionRequestRef.current) return;
          selectedIdRef.current = created.id;
          autoSelectOnPageLoadRef.current = false;
          setSelected(created);
          await markMerchantConversationRead(created.id);
          markMerchantConversationSeen(created.id, currentUser?.id);
          const refreshed = await fetchMerchantConversations({
            page: 1,
            pageSize: PAGE_SIZE,
          });
          if (!cancelled) {
            setPage(1);
            setConversations(refreshed.conversations || []);
            setTotalCount(refreshed.totalCount || 0);
          }
        } else if (
          items[0] &&
          page === 1 &&
          !hasRequest &&
          autoSelectOnPageLoadRef.current
        ) {
          setOpening(true);
          const requestId = ++selectionRequestRef.current;
          const opened = await fetchMerchantConversation(items[0].id);
          if (!cancelled && requestId === selectionRequestRef.current) {
            selectedIdRef.current = items[0].id;
            autoSelectOnPageLoadRef.current = false;
            setSelected(opened);
            setDraft(draftsRef.current.get(items[0].id) || "");
            await markMerchantConversationRead(items[0].id);
            markMerchantConversationSeen(items[0].id, currentUser?.id);
          }
        }
      })
      .catch((loadError) => {
        if (!cancelled)
          setError(
            loadError?.response?.data?.error?.message ||
              "Could not load messages.",
          );
      })
      .finally(() => {
        if (!cancelled && listRequestId === listRequestRef.current) {
          setLoading(false);
          setHasLoaded(true);
          setOpening(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [searchParams, currentUser?.id, page, listRefresh, requestRetry]);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const latestSelectedMessage = selected?.messages?.at(-1);

  useEffect(() => {
    if (!selected?.id) return undefined;
    let cancelled = false;
    const poll = async () => {
      if (document.visibilityState === "hidden" || cancelled) return;
      try {
        const incoming = await fetchMerchantConversation(selected.id, {
          after: latestSelectedMessage?.createdAt,
          afterId: latestSelectedMessage?.id,
        });
        if (cancelled || selectedIdRef.current !== selected.id) return;
        if (incoming.messages?.length) {
          setSelected((current) =>
            current?.id === selected.id
              ? {
                  ...current,
                  messages: [
                    ...current.messages,
                    ...incoming.messages.filter(
                      (message) =>
                        !current.messages.some(
                          (item) => item.id === message.id,
                        ),
                    ),
                  ],
                }
              : current,
          );
          await markMerchantConversationRead(selected.id);
          markMerchantConversationSeen(selected.id, currentUser?.id);
          setListRefresh((value) => value + 1);
        }
      } catch {
        // Keep the transcript usable and try again on the next interval.
      }
    };
    const timer = setInterval(poll, 8000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [
    selected?.id,
    latestSelectedMessage?.createdAt,
    latestSelectedMessage?.id,
    currentUser?.id,
  ]);

  const handleDeleteConversation = async () => {
    if (!pendingDelete || deleting) return;
    setDeleting(true);
    setError(null);
    try {
      await deleteMerchantConversation(pendingDelete.id);
      const remaining = conversations.filter(
        (item) => item.id !== pendingDelete.id,
      );
      setConversations(remaining);
      setTotalCount((count) => Math.max(0, count - 1));
      if (selected?.id === pendingDelete.id) {
        selectedIdRef.current = null;
        autoSelectOnPageLoadRef.current = true;
        selectionRequestRef.current += 1;
        setSelected(null);
        setDraft("");
      }
      draftsRef.current.delete(pendingDelete.id);
      pendingMessageIdsRef.current.delete(pendingDelete.id);
      setPendingDelete(null);
      if (remaining.length === 0 && page > 1) setPage((current) => current - 1);
      else setListRefresh((value) => value + 1);
    } catch (deleteError) {
      setError(
        deleteError?.response?.data?.error?.message ||
          "Could not delete this conversation.",
      );
    } finally {
      setDeleting(false);
    }
  };

  const selectConversation = async (conversation) => {
    const requestId = ++selectionRequestRef.current;
    selectedIdRef.current = conversation.id;
    autoSelectOnPageLoadRef.current = false;
    setSelected(null);
    setDraft(draftsRef.current.get(conversation.id) || "");
    setError(null);
    setOpening(true);
    try {
      const opened = await fetchMerchantConversation(conversation.id);
      if (requestId !== selectionRequestRef.current) return;
      setSelected(opened);
      await markMerchantConversationRead(conversation.id);
      markMerchantConversationSeen(conversation.id, currentUser?.id);
      setListRefresh((value) => value + 1);
    } catch (loadError) {
      if (requestId === selectionRequestRef.current)
        setError(
          loadError?.response?.data?.error?.message ||
            "Could not open this conversation.",
        );
    } finally {
      if (requestId === selectionRequestRef.current) setOpening(false);
    }
  };

  const loadEarlierMessages = async () => {
    if (!selected?.messages?.length) return;
    const conversationId = selected.id;
    try {
      const oldest = selected.messages[0];
      const older = await fetchMerchantConversation(conversationId, {
        before: oldest.createdAt,
        beforeId: oldest.id,
      });
      if (selectedIdRef.current !== conversationId) return;
      setSelected((current) =>
        current?.id === conversationId
          ? {
              ...current,
              messages: [
                ...older.messages.filter(
                  (message) =>
                    !current.messages.some((item) => item.id === message.id),
                ),
                ...current.messages,
              ],
              hasOlderMessages: older.hasOlderMessages,
            }
          : current,
      );
    } catch (loadError) {
      setError(
        loadError?.response?.data?.error?.message ||
          "Could not load earlier messages.",
      );
    }
  };

  const closeCompose = () => {
    if (composing) return;
    setComposeOpen(false);
    setComposeUsername("");
    setComposeError(null);
  };

  const handleCompose = async (event) => {
    event.preventDefault();
    const username = composeUsername.trim();
    if (!username || composing) return;
    setComposing(true);
    setComposeError(null);
    try {
      const created = await createMerchantConversationForUser(username);
      selectionRequestRef.current += 1;
      selectedIdRef.current = created.id;
      autoSelectOnPageLoadRef.current = false;
      setSelected(created);
      await markMerchantConversationRead(created.id);
      markMerchantConversationSeen(created.id, currentUser?.id);
      setPage(1);
      setListRefresh((value) => value + 1);
      setComposeOpen(false);
      setComposeUsername("");
    } catch (composeRequestError) {
      setComposeError(
        composeRequestError?.response?.data?.error?.message ||
          "Could not start a conversation with that user.",
      );
    } finally {
      setComposing(false);
    }
  };

  useEffect(() => {
    if (typeof messagesEndRef.current?.scrollIntoView === "function") {
      messagesEndRef.current.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }
  }, [selected?.id, selected?.messages?.length, sending]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!selected || !draft.trim() || sending) return;
    const conversationId = selected.id;
    const text = draft.trim();
    const pending = pendingMessageIdsRef.current.get(conversationId);
    const clientId =
      pending?.text === text ? pending.clientId : crypto.randomUUID();
    pendingMessageIdsRef.current.set(conversationId, { text, clientId });
    setSending(true);
    setError(null);
    try {
      const message = await sendMerchantMessage(conversationId, text, clientId);
      if (
        pendingMessageIdsRef.current.get(conversationId)?.clientId === clientId
      )
        pendingMessageIdsRef.current.delete(conversationId);
      setSelected((conversation) =>
        conversation?.id === conversationId
          ? { ...conversation, messages: [...conversation.messages, message] }
          : conversation,
      );
      setConversations((items) =>
        items.map((item) =>
          item.id === selected.id
            ? { ...item, lastMessage: message, updatedAt: message.createdAt }
            : item,
        ),
      );
      if (draftsRef.current.get(conversationId) === text) {
        draftsRef.current.delete(conversationId);
        if (selectedIdRef.current === conversationId) setDraft("");
      }
      setListRefresh((value) => value + 1);
    } catch (sendError) {
      setError(
        sendError?.response?.data?.error?.message ||
          "Could not send your message.",
      );
    } finally {
      setSending(false);
    }
  };

  if (loading && !hasLoaded) return <MessagesSkeleton />;

  return (
    <section className="merchantMessages merchantMessages--inbox">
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
              onClick={() => setComposeOpen(true)}
              aria-label="Message a buyer"
              title="Message a buyer"
            >
              <PersonAddAltOutlinedIcon fontSize="inherit" /> New message
            </button>
          )}
          <ForumOutlinedIcon aria-hidden="true" />
        </div>
      </div>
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
                setRequestRetry((value) => value + 1);
              }}
            >
              Retry opening conversation
            </Button>
          )}
        </div>
      )}
      <div className="merchantMessagesLayout">
        <div className="merchantConversationList">
          {!conversations.length && (
            <div className="merchantMessagesEmpty">
              <MessageGraphic />
              <strong>No conversations yet</strong>
              <span>
                When a buyer contacts your store, the conversation will appear
                here.
              </span>
            </div>
          )}
          {conversations.map((conversation) => {
            const other =
              conversation.buyer?.id === currentUser?.id
                ? conversation.store.name
                : conversation.buyer?.username;
            return (
              <div className="merchantConversationRow" key={conversation.id}>
                <button
                  type="button"
                  className={`merchantConversation${selected?.id === conversation.id ? " isSelected" : ""}`}
                  onClick={() => selectConversation(conversation)}
                >
                  <span className="merchantConversationContent">
                    <StoreAvatar
                      store={conversation.store}
                      size={38}
                      className="merchantConversationAvatar"
                    />
                    <span className="merchantConversationMeta">
                      <strong>{other || "Conversation"}</strong>
                      <span>
                        {conversation.lastMessage?.text || "No messages yet"}
                      </span>
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  className="merchantConversationDelete"
                  aria-label={`Delete conversation with ${other || "this user"}`}
                  title="Delete conversation"
                  onClick={() => setPendingDelete(conversation)}
                >
                  <DeleteOutlineOutlinedIcon />
                </button>
              </div>
            );
          })}
          {totalPages > 1 && (
            <div
              className="merchantConversationPagination"
              aria-label="Conversation pages"
            >
              <button
                type="button"
                disabled={page === 1}
                onClick={() => setPage((current) => current - 1)}
                aria-label="Previous page"
              >
                Previous
              </button>
              <span>
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page === totalPages}
                onClick={() => setPage((current) => current + 1)}
                aria-label="Next page"
              >
                Next
              </button>
            </div>
          )}
        </div>
        <div className="merchantConversationPanel">
          {opening ? (
            <div
              className="merchantConversationLoading"
              role="status"
              aria-live="polite"
            >
              <span className="merchantSpinner merchantSpinner--large" />
              <span>Opening conversation...</span>
            </div>
          ) : !selected ? (
            <div className="merchantMessagesEmpty">
              <MessageGraphic />
              <strong>Select a conversation</strong>
              <span>Choose a thread from the list to read and reply.</span>
            </div>
          ) : (
            <>
              <div className="merchantConversationTitle">
                <div className="merchantConversationTitleRow">
                  <StoreAvatar
                    store={selected.store}
                    size={36}
                    className="merchantConversationHeaderAvatar"
                  />
                  <div className="merchantConversationTitleText">
                    <strong>{selected.store.name}</strong>
                    <span>Conversation with {selected.buyer?.username}</span>
                  </div>
                </div>
              </div>
              <div className="merchantConversationMessages">
                {selected.hasOlderMessages && (
                  <Button size="small" onClick={loadEarlierMessages}>
                    Load earlier messages
                  </Button>
                )}
                {selected.messages.map((message) => {
                  const isMine = message.senderId === currentUser?.id;
                  const timestamp = formatMessageTimestamp(message.createdAt);

                  return (
                    <div
                      className={`merchantMessage${isMine ? " isMine" : ""}`}
                      key={message.id}
                    >
                      <div className="merchantMessageBubble">
                        {message.text}
                      </div>
                      {timestamp && (
                        <time
                          className="merchantMessageTimestamp"
                          dateTime={message.createdAt}
                        >
                          {timestamp}
                        </time>
                      )}
                    </div>
                  );
                })}
                {sending && (
                  <div className="merchantMessage merchantMessage--pending isMine">
                    <div className="merchantMessageBubble">Sending...</div>
                  </div>
                )}
                <span ref={messagesEndRef} aria-hidden="true" />
              </div>
              <form className="merchantMessageComposer" onSubmit={handleSubmit}>
                <input
                  value={draft}
                  onChange={(event) => {
                    const value = event.target.value;
                    setDraft(value);
                    if (selected?.id) draftsRef.current.set(selected.id, value);
                  }}
                  placeholder="Write a message..."
                  maxLength={2000}
                  aria-label="Message"
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  aria-label={sending ? "Sending message" : "Send message"}
                  title={sending ? "Sending message" : "Send message"}
                >
                  {sending ? (
                    <span className="merchantSpinner" />
                  ) : (
                    <SendOutlinedIcon />
                  )}
                </button>
              </form>
            </>
          )}
        </div>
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
        <SharedDialog
          open={composeOpen}
          busy={composing}
          onClose={closeCompose}
          aria-label="Message a buyer"
          slotProps={{ paper: { className: "merchantComposeDialog" } }}
        >
          <form className="merchantComposeForm" onSubmit={handleCompose}>
            <div className="merchantComposeIntro">
              <div className="merchantComposeGraphic" aria-hidden="true">
                <MessageGraphic />
                <span className="merchantComposePulse merchantComposePulse--one" />
                <span className="merchantComposePulse merchantComposePulse--two" />
                <span className="merchantComposePulse merchantComposePulse--three" />
              </div>
              <div>
                <h3>Message a buyer</h3>
                <p>Enter their username to start a conversation.</p>
              </div>
            </div>
            <div className="merchantComposeField">
              <label htmlFor="merchant-compose-username">Buyer username</label>
              <input
                id="merchant-compose-username"
                ref={composeUsernameRef}
                value={composeUsername}
                onChange={(event) => setComposeUsername(event.target.value)}
                placeholder="e.g. alex.morgan"
                maxLength={100}
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                aria-describedby="merchant-compose-hint"
                disabled={composing}
              />
              <span id="merchant-compose-hint">
                Use the username shown on the buyer&apos;s account.
              </span>
            </div>
            {composeError && (
              <div className="merchantComposeError" role="alert">
                {composeError}
              </div>
            )}
            <div className="merchantComposeButtons">
              <button
                type="button"
                className="merchantComposeCancelBtn"
                onClick={closeCompose}
                disabled={composing}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="merchantComposeSubmitBtn"
                disabled={composing || !composeUsername.trim()}
              >
                {composing ? (
                  <>
                    <span className="merchantSpinner" />
                    <span>Starting...</span>
                  </>
                ) : (
                  "Start conversation"
                )}
              </button>
            </div>
          </form>
        </SharedDialog>
      )}
    </section>
  );
}

export default Messages;
