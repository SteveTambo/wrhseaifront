// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { useQuery } from "@tanstack/react-query";
import {
  fetchMySavedTenantApiKey,
  fetchMyCategories,
} from "../../../api/storeApi";
import { fetchMyStoreProfile } from "../../../api/storeProfileApi";

export function useSavedStoreSession() {
  return useQuery({
    queryKey: ["saved-store-session"],
    queryFn: fetchMySavedTenantApiKey,
    retry: false,
  });
}

export function useOnboardingData(tenantSlug) {
  return useQuery({
    queryKey: ["store-onboarding", tenantSlug],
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
