// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { useQuery } from "@tanstack/react-query";
import { useAccountQueryKey } from "../../../lib/accountQueryScope";
import { fetchTeamMembers } from "../../../api/accountApi";
import {
  fetchMyProducts,
  fetchSharedProducts,
  fetchProductsSharedByMe,
} from "../../../api/storeApi";

export const PRODUCTS_PAGE_SIZE = 30;

export function useProductsListData(search = "") {
  return useQuery({
    queryKey: useAccountQueryKey(
      search
        ? ["merchant-products-overview", search]
        : ["merchant-products-overview"],
    ),
    queryFn: async () => {
      const params = { pageSize: PRODUCTS_PAGE_SIZE, search };
      const [ownedResult, sharedResult, sharedByMeResult, teamResult] =
        await Promise.allSettled([
          fetchMyProducts(params),
          fetchSharedProducts(params),
          fetchProductsSharedByMe(params),
          fetchTeamMembers(),
        ]);
      const members = (
        teamResult.status === "fulfilled" ? (teamResult.value ?? []) : []
      )
        .filter(Boolean)
        .map((member) => ({
          ...member,
          userId: member.userId ?? member.id ?? member.memberUserId ?? "",
          username: member.username ?? member.name ?? "Unknown team member",
        }))
        .filter((member) => member.userId);
      return {
        products:
          ownedResult.status === "fulfilled" ? (ownedResult.value ?? []) : [],
        sharedProducts:
          sharedResult.status === "fulfilled" ? (sharedResult.value ?? []) : [],
        productsSharedByMe:
          sharedByMeResult.status === "fulfilled"
            ? (sharedByMeResult.value ?? [])
            : [],
        teamMembers: members,
        ownedFailed: ownedResult.status === "rejected",
        sharedFailed: sharedResult.status === "rejected",
        sharedByMeFailed: sharedByMeResult.status === "rejected",
        teamFailed: teamResult.status === "rejected",
      };
    },
    retry: false,
  });
}
