import { useQuery } from "@tanstack/react-query";
import { fetchTeamMembers } from "../../../api/accountApi";
import {
  fetchMyProducts,
  fetchSharedProducts,
  fetchProductsSharedByMe,
} from "../../../api/storeApi";

export function useProductsListData() {
  return useQuery({
    queryKey: ["merchant-products-overview"],
    queryFn: async () => {
      const [ownedResult, sharedResult, sharedByMeResult, teamResult] =
        await Promise.allSettled([
          fetchMyProducts(),
          fetchSharedProducts(),
          fetchProductsSharedByMe(),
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
      };
    },
    retry: false,
  });
}
