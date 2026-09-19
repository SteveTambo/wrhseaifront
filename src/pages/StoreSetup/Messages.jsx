import React, { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useSelector } from "react-redux";
import ForumOutlinedIcon from "@mui/icons-material/ForumOutlined";
import SendOutlinedIcon from "@mui/icons-material/SendOutlined";
import ErrorOutlineOutlinedIcon from "@mui/icons-material/ErrorOutlineOutlined";
import MarkChatUnreadOutlinedIcon from "@mui/icons-material/MarkChatUnreadOutlined";
import {
  createMerchantConversation,
  fetchMerchantConversation,
  fetchMerchantConversations,
  sendMerchantMessage,
} from "../../api/merchantMessageApi";
import { selectCurrentUser } from "../../redux/authSlice";
import { markMerchantActivitySeen } from "../../lib/merchantNotifications";
import "./Messages.scss";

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
    <section className="merchantMessages merchantMessages--inbox" aria-label="Loading messages">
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
          <div className="merchantSkeletonBubbles"><span /><span /><span /></div>
          <span className="merchantSkeletonComposer" />
        </div>
      </div>
    </section>
  );
}

function Messages() {
  const [searchParams] = useSearchParams();
  const currentUser = useSelector(selectCurrentUser);
  const [conversations, setConversations] = useState([]);
  const [selected, setSelected] = useState(null);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState(null);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    markMerchantActivitySeen("messages", currentUser?.id);
    setLoading(true);
    fetchMerchantConversations()
      .then(async (items) => {
        if (cancelled) return;
        setConversations(items);
        const requestedStoreId = Number(searchParams.get("storeId"));
        const requested = items.find((item) => item.store.id === requestedStoreId);
        if (requested) {
          setOpening(true);
          setSelected(await fetchMerchantConversation(requested.id));
        } else if (requestedStoreId > 0) {
          setOpening(true);
          const created = await createMerchantConversation(requestedStoreId);
          setSelected(created);
          setConversations((current) => [{
            id: created.id,
            store: created.store,
            buyer: created.buyer,
            updatedAt: created.updatedAt,
            lastMessage: created.messages?.[created.messages.length - 1] || null,
          }, ...current]);
        } else if (items[0]) {
          setOpening(true);
          setSelected(await fetchMerchantConversation(items[0].id));
        }
      })
      .catch((loadError) => {
        if (!cancelled) setError(loadError?.response?.data?.error?.message || "Could not load messages.");
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
          setOpening(false);
        }
      });
    return () => { cancelled = true; };
  }, [searchParams, currentUser?.id]);

  const selectConversation = async (conversation) => {
    setError(null);
    setOpening(true);
    try {
      setSelected(await fetchMerchantConversation(conversation.id));
    } catch (loadError) {
      setError(loadError?.response?.data?.error?.message || "Could not open this conversation.");
    } finally {
      setOpening(false);
    }
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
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
      setConversations((items) => items.map((item) => (
        item.id === selected.id ? { ...item, lastMessage: message, updatedAt: message.createdAt } : item
      )));
      setDraft("");
    } catch (sendError) {
      setError(sendError?.response?.data?.error?.message || "Could not send your message.");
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
      {error && <div className="merchantMessagesError" role="alert"><ErrorOutlineOutlinedIcon /><span>{error}</span></div>}
      <div className="merchantMessagesLayout">
        <div className="merchantConversationList">
          {!conversations.length && <div className="merchantMessagesEmpty"><MessageGraphic /><strong>No conversations yet</strong><span>When a buyer contacts your store, the conversation will appear here.</span></div>}
          {conversations.map((conversation) => {
            const other = conversation.buyer?.id === currentUser?.id
              ? conversation.store.name
              : conversation.buyer?.username;
            return (
              <button
                type="button"
                className={`merchantConversation${selected?.id === conversation.id ? " isSelected" : ""}`}
                key={conversation.id}
                onClick={() => selectConversation(conversation)}
              >
                <strong>{other || "Conversation"}</strong>
                <span>{conversation.lastMessage?.text || "No messages yet"}</span>
              </button>
            );
          })}
        </div>
        <div className="merchantConversationPanel">
          {opening ? (
            <div className="merchantConversationLoading" role="status" aria-live="polite"><span className="merchantSpinner merchantSpinner--large" /><span>Opening conversation...</span></div>
          ) : !selected ? (
            <div className="merchantMessagesEmpty"><MessageGraphic /><strong>Select a conversation</strong><span>Choose a thread from the list to read and reply.</span></div>
          ) : (
            <>
              <div className="merchantConversationTitle">
                <strong>{selected.store.name}</strong>
                <span>Conversation with {selected.buyer?.username}</span>
              </div>
              <div className="merchantConversationMessages">
                {selected.messages.map((message) => (
                  <div className={`merchantMessageBubble${message.senderId === currentUser?.id ? " isMine" : ""}`} key={message.id}>
                    {message.text}
                  </div>
                ))}
                {sending && <div className="merchantMessageBubble merchantMessageBubble--pending">Sending...</div>}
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
                <button type="submit" disabled={sending || !draft.trim()} aria-label={sending ? "Sending message" : "Send message"} title={sending ? "Sending message" : "Send message"}>
                  {sending ? <span className="merchantSpinner" /> : <SendOutlinedIcon />}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

export default Messages;