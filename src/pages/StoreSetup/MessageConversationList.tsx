import type { Dispatch, SetStateAction } from "react";
import i18n, { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import DeleteOutlineOutlinedIcon from "@mui/icons-material/DeleteOutlineOutlined";
import { StoreAvatar, MessageGraphic } from "./MessagePrimitives";
import type { ConversationSummary } from "./messageTypes";

type MessageConversationListProps = {
  conversations: ConversationSummary[];
  selected: ConversationSummary | null;
  currentUser: { id?: string | number } | null;
  selectConversation: (conversation: ConversationSummary) => void;
  setPendingDelete: (conversation: ConversationSummary) => void;
  totalPages: number;
  page: number;
  setPage: Dispatch<SetStateAction<number>>;
};

export default function MessageConversationList({
  conversations,
  selected,
  currentUser,
  selectConversation,
  setPendingDelete,
  totalPages,
  page,
  setPage,
}: MessageConversationListProps) {
  const { t } = useTranslation();
  return (
    <div className="merchantConversationList">
      {!conversations.length && (
        <div className="merchantMessagesEmpty">
          <MessageGraphic />
          <strong>
            {t("merchant.messageConversationList.noConversationsYet")}
          </strong>
          <span>
            {t("merchant.messageConversationList.whenABuyerContactsYour")}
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
                  <strong>
                    {other ||
                      t("merchant.messageConversationList.conversation")}
                  </strong>
                  <span>
                    {conversation.lastMessage?.text ||
                      t("merchant.messageConversationList.noMessagesYet")}
                  </span>
                </span>
              </span>
            </button>
            <button
              type="button"
              className="merchantConversationDelete"
              aria-label={i18n.t("merchantMsg.deleteConversationWith", {
                name: other || i18n.t("merchantMsg.thisUser"),
              })}
              title={t("merchant.messageConversationList.deleteConversation")}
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
          aria-label={t("merchant.messageConversationList.conversationPages")}
        >
          <button
            type="button"
            disabled={page === 1}
            onClick={() => setPage((current) => current - 1)}
            aria-label={t("merchant.messageConversationList.previousPage")}
          >
            {t("merchant.messageConversationList.previous")}
          </button>
          <span>
            {t("merchant.messageConversationList.page")} {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page === totalPages}
            onClick={() => setPage((current) => current + 1)}
            aria-label={t("merchant.messageConversationList.nextPage")}
          >
            {t("merchant.messageConversationList.next")}
          </button>
        </div>
      )}
    </div>
  );
}
