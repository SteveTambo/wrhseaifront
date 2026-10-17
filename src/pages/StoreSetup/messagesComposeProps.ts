import type {
  ComponentProps,
  Dispatch,
  MutableRefObject,
  RefObject,
  SetStateAction,
} from "react";
import type MessagesView from "./MessagesView";
import type ComposeBuyerDialog from "./ComposeBuyerDialog";

type ComposeProps = ComponentProps<typeof ComposeBuyerDialog>;

export const MESSAGE_PAGE_SIZE = 10;

interface Options {
  isMerchantView: boolean;
  composeOpen: boolean;
  composing: ComposeProps["composing"];
  onClose: ComposeProps["onClose"];
  onSubmit: ComposeProps["onSubmit"];
  usernameRef: RefObject<HTMLInputElement | null>;
  username: ComposeProps["username"];
  setUsername: ComposeProps["setUsername"];
  error: ComposeProps["error"];
}

export function getMessagesComposeProps({
  isMerchantView,
  composeOpen,
  ...props
}: Options): ComponentProps<typeof MessagesView>["composeProps"] {
  return isMerchantView && composeOpen ? { open: composeOpen, ...props } : null;
}

export function getMessageOpeningRetryProps({
  searchParams,
  setError,
  handledRequestRef,
  setRequestRetry,
}: {
  searchParams: URLSearchParams;
  setError: Dispatch<SetStateAction<string | null>>;
  handledRequestRef: MutableRefObject<string | null>;
  setRequestRetry: Dispatch<SetStateAction<number>>;
}) {
  return {
    canRetryOpening:
      searchParams.has("storeId") || searchParams.has("username"),
    onRetryOpening: () => {
      setError(null);
      handledRequestRef.current = null;
      setRequestRetry((value) => value + 1);
    },
  };
}
