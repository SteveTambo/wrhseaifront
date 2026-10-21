import type { ComponentProps } from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import Button from "@mui/material/Button";
import ForumOutlinedIcon from "@mui/icons-material/ForumOutlined";
import ErrorOutlineOutlinedIcon from "@mui/icons-material/ErrorOutlineOutlined";
import PersonAddAltOutlinedIcon from "@mui/icons-material/PersonAddAltOutlined";
import ConfirmDialog from "../../components/ConfirmDialog/ConfirmDialog";
import { formatMessageTimestamp, MessagesSkeleton } from "./MessagePrimitives";
import MessageConversationList from "./MessageConversationList";
import MessageThread from "./MessageThread";
import ComposeBuyerDialog from "./ComposeBuyerDialog";
import type { Conversation, ConversationSummary } from "./messageTypes";

type CurrentUser = {
  id?: string | number;
  username?: string;
} | null;

interface MessagesViewProps {
  isLoading: boolean;
  isMerchantView: boolean;
  onCompose: () => void;
  error: string | null;
  canRetryOpening: boolean;
  onRetryOpening: () => void;
  conversations: ConversationSummary[];
  selected: Conversation | null;
  currentUser: CurrentUser;
  selectConversation: ComponentProps<
    typeof MessageConversationList
  >["selectConversation"];
  setPendingDelete: ComponentProps<
    typeof MessageConversationList
  >["setPendingDelete"];
  totalPages: number;
  page: number;
  setPage: ComponentProps<typeof MessageConversationList>["setPage"];
  opening: boolean;
  loadEarlierMessages: ComponentProps<
    typeof MessageThread
  >["loadEarlierMessages"];
  sending: boolean;
  messagesEndRef: ComponentProps<typeof MessageThread>["messagesEndRef"];
  handleSubmit: ComponentProps<typeof MessageThread>["handleSubmit"];
  draft: string;
  setDraft: ComponentProps<typeof MessageThread>["setDraft"];
  draftsRef: ComponentProps<typeof MessageThread>["draftsRef"];
  pendingDelete: ConversationSummary | null;
  deleting: boolean;
  handleDeleteConversation: () => void;
  closeDelete: () => void;
  composeProps: ComponentProps<typeof ComposeBuyerDialog> | null;
}

function MessagesHeader({
  isMerchantView,
  onCompose,
}: Pick<MessagesViewProps, "isMerchantView" | "onCompose">) {
  const { t } = useTranslation();
  return (
    <div className="merchantMessagesHeader">
      <div>
        <span className="merchantMessagesKicker">
          {t("merchant.messagesView.merchantInbox")}
        </span>
        <h2>{t("merchant.messagesView.messages")}</h2>
      </div>
      <div className="merchantMessagesHeaderActions">
        {isMerchantView && (
          <button
            type="button"
            className="merchantNewMessageBtn"
            onClick={onCompose}
            aria-label={t("merchant.messagesView.messageABuyer")}
            title={t("merchant.messagesView.messageABuyer")}
          >
            <PersonAddAltOutlinedIcon fontSize="inherit" />{" "}
            {t("merchant.messagesView.newMessage")}
          </button>
        )}
        <ForumOutlinedIcon aria-hidden="true" />
      </div>
    </div>
  );
}

export default function MessagesView({
  isLoading,
  isMerchantView,
  onCompose,
  error,
  canRetryOpening,
  onRetryOpening,
  conversations,
  selected,
  currentUser,
  selectConversation,
  setPendingDelete,
  totalPages,
  page,
  setPage,
  opening,
  loadEarlierMessages,
  sending,
  messagesEndRef,
  handleSubmit,
  draft,
  setDraft,
  draftsRef,
  pendingDelete,
  deleting,
  handleDeleteConversation,
  closeDelete,
  composeProps,
}: MessagesViewProps) {
  const { t } = useTranslation();
  if (isLoading) return <MessagesSkeleton page={!isMerchantView} />;

  return (
    <section
      className={`merchantMessages merchantMessages--inbox${isMerchantView ? "" : " merchantMessages--page"}`}
    >
      <MessagesHeader isMerchantView={isMerchantView} onCompose={onCompose} />
      {error && (
        <div className="merchantMessagesError" role="alert">
          <ErrorOutlineOutlinedIcon />
          <span>{error}</span>
          {canRetryOpening && (
            <Button size="small" color="inherit" onClick={onRetryOpening}>
              {t("merchant.messagesView.retryOpeningConversation")}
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
        title={t("merchant.messagesView.deleteThisConversation")}
        message="This removes the conversation and its messages for both participants. This cannot be undone."
        confirmLabel={t("merchant.messagesView.deleteConversation")}
        busy={deleting}
        onConfirm={handleDeleteConversation}
        onClose={closeDelete}
      />
      {composeProps && <ComposeBuyerDialog {...composeProps} />}
    </section>
  );
}
