// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { useQuery } from "@tanstack/react-query";
import { fetchAccount, fetchTeamMembersPage } from "../../../api/accountApi";
import { fetchMyProducts } from "../../../api/storeApi";

export function useAccountProfileData() {
  return useQuery({
    queryKey: ["account-profile"],
    queryFn: fetchAccount,
    retry: false,
  });
}

export function useTeamData({ enabled, page, productId }) {
  const members = useQuery({
    queryKey: ["team-members", { page, productId }],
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
    queryKey: ["team-products"],
    queryFn: fetchMyProducts,
    enabled,
    retry: false,
  });
  return { members, products };
}
