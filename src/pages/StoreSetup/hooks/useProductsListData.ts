import { useQuery } from "@tanstack/react-query";
import i18n from "../../../i18n";
import "../../../i18n/lazy";
import { fetchTeamMembers } from "../../../api/accountApi";
import {
  fetchMyProducts,
  fetchSharedProducts,
  fetchProductsSharedByMe,
} from "../../../api/storeApi";
import { useAccountQueryKey } from "../../../lib/accountQueryScope";

export const PRODUCTS_PAGE_SIZE = 30;

type TeamMemberAliases = {
  memberUserId?: string | null;
  name?: string | null;
};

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
          fetchMyProducts({ ...params, status: "published" }),
          fetchSharedProducts(params),
          fetchProductsSharedByMe(params),
          fetchTeamMembers(),
        ]);
      const members = (
        teamResult.status === "fulfilled" ? (teamResult.value ?? []) : []
      )
        .filter(Boolean)
        .map((member) => {
          const legacyMember = member as typeof member & TeamMemberAliases;
          return {
            ...member,
            userId:
              legacyMember.userId ??
              legacyMember.id ??
              legacyMember.memberUserId ??
              "",
            username:
              legacyMember.username ??
              legacyMember.name ??
              i18n.t("merchantMsg.unknownMember"),
          };
        })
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
