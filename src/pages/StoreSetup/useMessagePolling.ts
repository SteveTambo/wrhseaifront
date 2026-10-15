import { useEffect } from "react";
import {
  fetchMerchantConversation,
  markMerchantConversationRead,
} from "../../api/merchantMessageApi";
import { markMerchantConversationSeen } from "../../lib/merchantNotifications";
import type { Conversation, EntityId, MerchantMessage } from "./messageTypes";

interface Options {
  selected: Conversation | null;
  userId?: EntityId;
  selectedIdRef: { current: EntityId | null };
  setSelected: (
    value:
      | Conversation
      | null
      | ((current: Conversation | null) => Conversation | null),
  ) => void;
  setListRefresh: (value: number | ((current: number) => number)) => void;
}

export default function useMessagePolling({
  selected,
  userId,
  selectedIdRef,
  setSelected,
  setListRefresh,
}: Options) {
  const latestSelectedMessage = selected?.messages.at(-1);

  useEffect(() => {
    if (!selected?.id) return undefined;
    let cancelled = false;
    const poll = async () => {
      if (document.visibilityState === "hidden" || cancelled) return;
      try {
        const incoming = await fetchMerchantConversation(selected.id, {
          after: latestSelectedMessage?.createdAt,
          afterId: latestSelectedMessage?.id,
        });
        if (cancelled || selectedIdRef.current !== selected.id) return;
        if (incoming.messages?.length) {
          setSelected((current) =>
            current?.id === selected.id
              ? {
                  ...current,
                  messages: [
                    ...current.messages,
                    ...incoming.messages.filter(
                      (message: MerchantMessage) =>
                        !current.messages.some(
                          (item) => item.id === message.id,
                        ),
                    ),
                  ],
                }
              : current,
          );
          await markMerchantConversationRead(selected.id);
          markMerchantConversationSeen(selected.id, userId);
          setListRefresh((value) => value + 1);
        }
      } catch {
        // Keep the transcript usable and try again on the next interval.
      }
    };
    const timer = setInterval(poll, 8000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [
    selected?.id,
    latestSelectedMessage?.createdAt,
    latestSelectedMessage?.id,
    userId,
    selectedIdRef,
    setSelected,
    setListRefresh,
  ]);
}
