import React, { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useSelector } from "react-redux";
import ForumOutlinedIcon from "@mui/icons-material/ForumOutlined";
import SendOutlinedIcon from "@mui/icons-material/SendOutlined";
import ErrorOutlineOutlinedIcon from "@mui/icons-material/ErrorOutlineOutlined";
import MarkChatUnreadOutlinedIcon from "@mui/icons-material/MarkChatUnreadOutlined";
import DeleteOutlineOutlinedIcon from "@mui/icons-material/DeleteOutlineOutlined";
import {
  createMerchantConversation,
  fetchMerchantConversation,
  fetchMerchantConversations,
  deleteMerchantConversation,
  sendMerchantMessage,
} from "../../api/merchantMessageApi";
import { selectCurrentUser } from "../../redux/authSlice";
import { markMerchantActivitySeen } from "../../lib/merchantNotifications";
import ConfirmDialog from "../../components/ConfirmDialog/ConfirmDialog";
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
  return (
    <span
      className={`merchantStoreAvatar merchantStoreAvatar--fallback ${className}`.trim()}
      aria-label={store?.name || "Store"}
      title={store?.name || "Store"}
      style={{
        width: size,
        height: size,
        fontSize: `${Math.max(12, size * 0.4)}px`,
      }}
    >
      {fallback}
    </span>
  );
}

function formatMessageTimestamp(value) {
  if (!value) return "";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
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
  const [searchParams] = useSearchParams();
  const currentUser = useSelector(selectCurrentUser);
  const [conversations, setConversations] = useState([]);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [selected, setSelected] = useState(null);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    markMerchantActivitySeen("messages", currentUser?.id);
    setLoading(true);
    fetchMerchantConversations({ page, pageSize: PAGE_SIZE })
      .then(async ({ conversations: items = [], totalCount: total = 0 }) => {
        if (cancelled) return;
        setConversations(items);
        setTotalCount(total);
        const requestedStoreId = Number(searchParams.get("storeId"));
        const requested = items.find(
          (item) => item.store.id === requestedStoreId,
        );
        if (requested) {
          setOpening(true);
          setSelected(await fetchMerchantConversation(requested.id));
        } else if (requestedStoreId > 0) {
          setOpening(true);
          const created = await createMerchantConversation(requestedStoreId);
          setSelected(created);
          setConversations((current) => [
            {
              id: created.id,
              store: created.store,
              buyer: created.buyer,
              updatedAt: created.updatedAt,
              lastMessage:
                created.messages?.[created.messages.length - 1] || null,
            },
            ...current,
          ]);
        } else if (items[0] && page === 1) {
          setOpening(true);
          setSelected(await fetchMerchantConversation(items[0].id));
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
        if (!cancelled) {
          setLoading(false);
          setOpening(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [searchParams, currentUser?.id, page]);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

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
        setSelected(null);
        setDraft("");
      }
      setPendingDelete(null);
      if (!remaining.length && page > 1) setPage((current) => current - 1);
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
    setError(null);
    setOpening(true);
    try {
      setSelected(await fetchMerchantConversation(conversation.id));
    } catch (loadError) {
      setError(
        loadError?.response?.data?.error?.message ||
          "Could not open this conversation.",
      );
    } finally {
      setOpening(false);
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
    setSending(true);
    setError(null);
    try {
      const message = await sendMerchantMessage(selected.id, draft.trim());
      setSelected((conversation) => ({
        ...conversation,
        messages: [...conversation.messages, message],
      }));
      setConversations((items) =>
        items.map((item) =>
          item.id === selected.id
            ? { ...item, lastMessage: message, updatedAt: message.createdAt }
            : item,
        ),
      );
      setDraft("");
    } catch (sendError) {
      setError(
        sendError?.response?.data?.error?.message ||
          "Could not send your message.",
      );
    } finally {
      setSending(false);
    }
  };

  if (loading) return <MessagesSkeleton />;

  return (
    <section className="merchantMessages merchantMessages--inbox">
      <div className="merchantMessagesHeader">
        <div>
          <span className="merchantMessagesKicker">Merchant inbox</span>
          <h2>Messages</h2>
        </div>
        <ForumOutlinedIcon aria-hidden="true" />
      </div>
      {error && (
        <div className="merchantMessagesError" role="alert">
          <ErrorOutlineOutlinedIcon />
          <span>{error}</span>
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
                  onChange={(event) => setDraft(event.target.value)}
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
    </section>
  );
}

export default Messages;
