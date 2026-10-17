export type EntityId = string | number;

export interface MerchantMessage {
  id: EntityId;
  createdAt: string;
  text: string;
  senderId?: EntityId | null;
}

export interface ConversationSummary {
  id: EntityId;
  store: { id?: EntityId; name: string; logoUrl?: string | null };
  buyer?: { username?: string | null; id?: EntityId } | null;
  lastMessage?: { text?: string | null } | null;
  unread?: boolean;
}

export interface Conversation extends ConversationSummary {
  messages: MerchantMessage[];
  hasOlderMessages?: boolean;
}

export interface ConversationPage {
  conversations?: ConversationSummary[];
  totalCount?: number;
  unreadCount?: number;
}

export interface ConversationMessagesOptions {
  before?: string;
  beforeId?: EntityId;
  after?: string;
  afterId?: EntityId;
}
