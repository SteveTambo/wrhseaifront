import type { FormEventHandler, MutableRefObject, RefObject } from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import Button from "@mui/material/Button";
import SendOutlinedIcon from "@mui/icons-material/SendOutlined";
import { StoreAvatar, MessageGraphic } from "./MessagePrimitives";
import type { Conversation } from "./messageTypes";

type MessageThreadProps = {
  opening: boolean;
  selected: Conversation | null;
  currentUser: { id?: string | number } | null;
  loadEarlierMessages: () => void;
  formatMessageTimestamp: (value: string) => string;
  sending: boolean;
  messagesEndRef: RefObject<HTMLSpanElement>;
  handleSubmit: FormEventHandler<HTMLFormElement>;
  draft: string;
  setDraft: (draft: string) => void;
  draftsRef: MutableRefObject<Map<string | number, string>>;
};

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
}: MessageThreadProps) {
  const { t } = useTranslation();
  return (
    <div className="merchantConversationPanel">
      {opening ? (
        <div
          className="merchantConversationLoading"
          role="status"
          aria-live="polite"
        >
          <span className="merchantSpinner merchantSpinner--large" />
          <span>{t("merchant.messageThread.openingConversation")}</span>
        </div>
      ) : !selected ? (
        <div className="merchantMessagesEmpty">
          <MessageGraphic />
          <strong>{t("merchant.messageThread.selectAConversation")}</strong>
          <span>{t("merchant.messageThread.chooseAThreadFromThe")}</span>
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
                <span>
                  {t("merchant.messageThread.conversationWith")}{" "}
                  {selected.buyer?.username}
                </span>
              </div>
            </div>
          </div>
          <div className="merchantConversationMessages">
            {selected.hasOlderMessages && (
              <Button size="small" onClick={loadEarlierMessages}>
                {t("merchant.messageThread.loadEarlierMessages")}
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
            })}
            {sending && (
              <div className="merchantMessage merchantMessage--pending isMine">
                <div className="merchantMessageBubble">
                  {t("merchant.messageThread.sending")}
                </div>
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
              placeholder={t("merchant.messageThread.writeAMessage")}
              maxLength={2000}
              aria-label={t("merchant.messageThread.message")}
            />
            <button
              type="submit"
              disabled={sending || !draft.trim()}
              aria-label={
                sending
                  ? t("merchant.messageThread.sendingMessage")
                  : t("merchant.messageThread.sendMessage")
              }
              title={
                sending
                  ? t("merchant.messageThread.sendingMessage")
                  : t("merchant.messageThread.sendMessage")
              }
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
