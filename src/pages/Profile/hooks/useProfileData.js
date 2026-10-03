// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { useQuery } from "@tanstack/react-query";
import { useAccountQueryKey } from "../../../lib/accountQueryScope";
import { fetchAccount, fetchTeamMembersPage } from "../../../api/accountApi";
import { fetchMyProducts } from "../../../api/storeApi";

export function useAccountProfileData() {
  return useQuery({
    queryKey: useAccountQueryKey(["account-profile"]),
    queryFn: ({ signal }) => fetchAccount({ signal }),
    retry: false,
  });
}

export function useTeamData({ enabled, page, productId }) {
  const members = useQuery({
    queryKey: useAccountQueryKey(["team-members", { page, productId }]),
    queryFn: () =>
      fetchTeamMembersPage({
        page,
        pageSize: 20,
        productId: productId === "ALL" ? undefined : productId,
      }),
    enabled,
    retry: false,
  });
  const products = useQuery({
    queryKey: useAccountQueryKey(["team-products"]),
    queryFn: fetchMyProducts,
    enabled,
    retry: false,
  });
  return { members, products };
}
