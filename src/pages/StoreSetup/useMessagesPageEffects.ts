import { useEffect, type RefObject } from "react";
import type { Conversation, EntityId } from "./messageTypes";
import useMessageConversationLoader from "./useMessageConversationLoader";
import useMessagePolling from "./useMessagePolling";

interface Options {
  composeOpen: boolean;
  composeUsernameRef: RefObject<HTMLInputElement | null>;
  messagesEndRef: RefObject<HTMLDivElement | null>;
  selected: Conversation | null;
  sending: boolean;
  userId?: EntityId;
  loader: Parameters<typeof useMessageConversationLoader>[0];
  selectedIdRef: { current: EntityId | null };
  setSelected: Parameters<typeof useMessagePolling>[0]["setSelected"];
  setListRefresh: Parameters<typeof useMessagePolling>[0]["setListRefresh"];
}

export default function useMessagesPageEffects({
  composeOpen,
  composeUsernameRef,
  messagesEndRef,
  selected,
  sending,
  userId,
  loader,
  selectedIdRef,
  setSelected,
  setListRefresh,
}: Options) {
  useEffect(() => {
    if (composeOpen) composeUsernameRef.current?.focus();
  }, [composeOpen, composeUsernameRef]);

  useMessageConversationLoader(loader);
  useMessagePolling({
    selected,
    userId,
    selectedIdRef,
    setSelected,
    setListRefresh,
  });

  useEffect(() => {
    if (typeof messagesEndRef.current?.scrollIntoView === "function") {
      messagesEndRef.current.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }
  }, [messagesEndRef, selected?.id, selected?.messages?.length, sending]);
}
