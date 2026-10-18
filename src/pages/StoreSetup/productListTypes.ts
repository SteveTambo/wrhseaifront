export type ProductTab =
  "owned" | "drafts" | "shared" | "sharedByMe" | "archived";
export type ListTab = Exclude<ProductTab, "archived" | "drafts">;
export type ProductItem = {
  id: string | number;
  title?: string;
  img?: string | null;
  price?: number | string;
  quantity?: number | string | null;
  type?: string;
  eventStage?: string | null;
  isPinned?: boolean;
  isDraft?: boolean;
  sharedBy?: string;
  sharedWith?: Array<{ id: string | number; username?: string }>;
  eventDate?: unknown;
  cinemaScreening?: { status?: string | null; endsAt?: unknown } | null;
  shareCursor?: string | number;
  [field: string]: unknown;
};
export type TeamMember = {
  id?: string | number;
  userId: string | number;
  username?: string;
};
export type ProductTabFlags = Record<ListTab, boolean>;
