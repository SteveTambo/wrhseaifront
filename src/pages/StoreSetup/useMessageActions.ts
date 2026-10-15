import useConversationSelection from "./useConversationSelection";
import useMessageCompose from "./useMessageCompose";
import useMessageSend from "./useMessageSend";
import type { MessageActionOptions } from "./messageActionTypes";

/** Conversation, compose and send actions for the merchant inbox. */
export default function useMessageActions(options: MessageActionOptions) {
  const { handleDeleteConversation, selectConversation, loadEarlierMessages } =
    useConversationSelection(options);
  const { closeCompose, handleCompose } = useMessageCompose(options);
  const { handleSubmit } = useMessageSend(options);
  return {
    handleDeleteConversation,
    selectConversation,
    loadEarlierMessages,
    closeCompose,
    handleCompose,
    handleSubmit,
  };
}
