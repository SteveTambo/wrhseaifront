import type { Dispatch, SetStateAction } from "react";
import type { fetchTeamMembersPage } from "../../api/accountApi";
import type { fetchMyProducts } from "../../api/storeApi";
import type { AsyncActionState } from "../../hooks/useAsyncAction";

export type TeamMember = Awaited<
  ReturnType<typeof fetchTeamMembersPage>
>["members"][number];
export type TeamProduct = Awaited<ReturnType<typeof fetchMyProducts>>[number];
export type SetState<T> = Dispatch<SetStateAction<T>>;
export type TeamAddAction = AsyncActionState<string>;
export type RunAddTeamMember = (input: {
  username: string;
  code: string;
}) => Promise<void>;
