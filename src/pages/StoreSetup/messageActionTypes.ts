export type Message = {
  id: string | number;
  createdAt: string;
  [key: string]: unknown;
};
export type ConversationSummary = {
  id: string | number;
  [key: string]: unknown;
};
export type Conversation = {
  id: string | number;
  messages: Message[];
  hasOlderMessages?: boolean;
  [key: string]: unknown;
};
export type ConversationListSetter = (
  value:
    | ConversationSummary[]
    | ((previous: ConversationSummary[]) => ConversationSummary[]),
) => void;
export type SelectedConversationSetter = (
  value:
    | Conversation
    | null
    | ((previous: Conversation | null) => Conversation | null),
) => void;
export type NumberSetter = (
  value: number | ((previous: number) => number),
) => void;
export type MessageActionOptions = {
  pendingDelete: ConversationSummary | null;
  deleting: boolean;
  conversations: ConversationSummary[];
  selected: Conversation | null;
  page: number;
  currentUser: { id?: string } | null;
  setDeleting: (value: boolean) => void;
  setError: (value: string | null) => void;
  setConversations: ConversationListSetter;
  setTotalCount: NumberSetter;
  selectedIdRef: { current: string | number | null };
  autoSelectOnPageLoadRef: { current: boolean };
  selectionRequestRef: { current: number };
  setSelected: SelectedConversationSetter;
  setDraft: (value: string) => void;
  draftsRef: { current: Map<string | number, string> };
  pendingMessageIdsRef: {
    current: Map<string | number, { text: string; clientId: string }>;
  };
  setPendingDelete: (value: ConversationSummary | null) => void;
  setPage: NumberSetter;
  setListRefresh: NumberSetter;
  setOpening: (value: boolean) => void;
  composeUsername: string;
  composing: boolean;
  setComposeOpen: (value: boolean) => void;
  setComposeUsername: (value: string) => void;
  setComposeError: (value: string | null) => void;
  setComposing: (value: boolean) => void;
  sending: boolean;
  draft: string;
  setSending: (value: boolean) => void;
};
/** @param {MessageActionOptions} options */
