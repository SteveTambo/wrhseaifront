import Button from "@mui/material/Button";
import SendOutlinedIcon from "@mui/icons-material/SendOutlined";
import { StoreAvatar, MessageGraphic } from "./MessagePrimitives";

/** @param {any} props */
export default function MessageThread({
  opening,
  selected,
  currentUser,
  loadEarlierMessages,
  formatMessageTimestamp,
  sending,
  messagesEndRef,
  handleSubmit,
  draft,
  setDraft,
  draftsRef,
}) {
  return (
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
            {selected.messages.map(
              /** @param {any} message */ (message) => {
                const isMine = message.senderId === currentUser?.id;
                const timestamp = formatMessageTimestamp(message.createdAt);
                return (
                  <div
                    className={`merchantMessage${isMine ? " isMine" : ""}`}
                    key={message.id}
                  >
                    <div className="merchantMessageBubble">{message.text}</div>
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
              },
            )}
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
  );
}
