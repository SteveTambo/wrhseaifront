export type ProductTab =
  "owned" | "drafts" | "shared" | "sharedByMe" | "archived";
export type ListTab = Exclude<ProductTab, "archived" | "drafts">;
export type ProductItem = {
  id: string | number;
  title?: string;
  img?: string | null;
  price?: number | string;
  quantity?: number | string;
  type?: string;
  eventStage?: string | null;
  isPinned?: boolean;
  isDraft?: boolean;
  shareCursor?: string | number;
  [field: string]: unknown;
};
export type TeamMember = { userId: string | number; username?: string };
export type ProductTabFlags = Record<ListTab, boolean>;
