// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { useQuery } from "@tanstack/react-query";
import { useAccountQueryKey } from "../../../lib/accountQueryScope";
import {
  fetchMySavedTenantApiKey,
  fetchMyCategories,
} from "../../../api/storeApi";
import { fetchMyStoreProfile } from "../../../api/storeProfileApi";

export function useSavedStoreSession() {
  return useQuery({
    queryKey: useAccountQueryKey(["saved-store-session"]),
    queryFn: fetchMySavedTenantApiKey,
    retry: false,
  });
}

export function useOnboardingData(tenantSlug) {
  return useQuery({
    queryKey: useAccountQueryKey(["store-onboarding", tenantSlug]),
    queryFn: async () => {
      const [store, categories] = await Promise.all([
        fetchMyStoreProfile(),
        fetchMyCategories(tenantSlug),
      ]);
      return { store, categories };
    },
    enabled: Boolean(tenantSlug),
    retry: false,
  });
}
