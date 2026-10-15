import {
  createMerchantConversationForUser,
  markMerchantConversationRead,
} from "../../api/merchantMessageApi";
import { markMerchantConversationSeen } from "../../lib/merchantNotifications";
import { asApiError } from "../../lib/apiErrorMessage";
import type { MessageActionOptions } from "./messageActionTypes";

export default function useMessageCompose(options: MessageActionOptions) {
  const closeCompose = () => {
    if (options.composing) return;
    options.setComposeOpen(false);
    options.setComposeUsername("");
    options.setComposeError(null);
  };

  /** @param {import("react").FormEvent} event */
  const handleCompose = async (event: import("react").FormEvent) => {
    event.preventDefault();
    const username = options.composeUsername.trim();
    if (!username || options.composing) return;
    options.setComposing(true);
    options.setComposeError(null);
    try {
      const created = await createMerchantConversationForUser(username);
      options.selectionRequestRef.current += 1;
      options.selectedIdRef.current = created.id;
      options.autoSelectOnPageLoadRef.current = false;
      options.setSelected(created);
      await markMerchantConversationRead(created.id);
      markMerchantConversationSeen(created.id, options.currentUser?.id);
      options.setPage(1);
      options.setListRefresh((value) => value + 1);
      options.setComposeOpen(false);
      options.setComposeUsername("");
    } catch (caught) {
      const composeRequestError = asApiError(caught);
      options.setComposeError(
        composeRequestError?.response?.data?.error?.message ||
          "Could not start a conversation with that user.",
      );
    } finally {
      options.setComposing(false);
    }
  };

  return { closeCompose, handleCompose };
}
