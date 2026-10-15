import type { Dispatch, SetStateAction } from "react";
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
  return (
    <div className="merchantConversationList">
      {!conversations.length && (
        <div className="merchantMessagesEmpty">
          <MessageGraphic />
          <strong>No conversations yet</strong>
          <span>
            When a buyer contacts your store, the conversation will appear here.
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
  );
}
