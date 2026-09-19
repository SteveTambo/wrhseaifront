import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useSelector } from "react-redux";
import ForumOutlinedIcon from "@mui/icons-material/ForumOutlined";
import SendOutlinedIcon from "@mui/icons-material/SendOutlined";
import {
  createMerchantConversation,
  fetchMerchantConversation,
  fetchMerchantConversations,
  sendMerchantMessage,
} from "../../api/merchantMessageApi";
import { selectCurrentUser } from "../../redux/authSlice";
import "./Messages.scss";

function Messages() {
  const [searchParams] = useSearchParams();
  const currentUser = useSelector(selectCurrentUser);
  const [conversations, setConversations] = useState([]);
  const [selected, setSelected] = useState(null);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchMerchantConversations()
      .then(async (items) => {
        if (cancelled) return;
        setConversations(items);
        const requestedStoreId = Number(searchParams.get("storeId"));
        const requested = items.find((item) => item.store.id === requestedStoreId);
        if (requested) {
          setSelected(await fetchMerchantConversation(requested.id));
        } else if (requestedStoreId > 0) {
          setSelected(await createMerchantConversation(requestedStoreId));
        } else if (items[0]) {
          setSelected(await fetchMerchantConversation(items[0].id));
        }
      })
      .catch((loadError) => {
        if (!cancelled) setError(loadError?.response?.data?.error?.message || "Could not load messages.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [searchParams]);

  const selectConversation = async (conversation) => {
    setError(null);
    try {
      setSelected(await fetchMerchantConversation(conversation.id));
    } catch (loadError) {
      setError(loadError?.response?.data?.error?.message || "Could not open this conversation.");
    }
  };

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

  if (loading) return <section className="merchantMessages"><p>Loading messages...</p></section>;

  return (
    <section className="merchantMessages merchantMessages--inbox">
      <div className="merchantMessagesHeader">
        <div>
          <span className="merchantMessagesKicker">Merchant inbox</span>
          <h2>Messages</h2>
        </div>
        <ForumOutlinedIcon aria-hidden="true" />
      </div>
      {error && <p className="merchantMessagesError" role="alert">{error}</p>}
      <div className="merchantMessagesLayout">
        <div className="merchantConversationList">
          {!conversations.length && <p className="merchantMessagesEmpty">No conversations yet.</p>}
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
          {!selected ? (
            <p className="merchantMessagesEmpty">Choose a conversation to begin.</p>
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
              </div>
              <form className="merchantMessageComposer" onSubmit={handleSubmit}>
                <input
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder="Write a message..."
                  maxLength={2000}
                  aria-label="Message"
                />
                <button type="submit" disabled={sending || !draft.trim()} aria-label="Send message" title="Send message">
                  <SendOutlinedIcon />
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