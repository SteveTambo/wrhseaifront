import { useQuery } from "@tanstack/react-query";
import { useAccountQueryKey } from "../../../lib/accountQueryScope";
import { fetchAreas } from "../../../api/marketplaceApi";
import { fetchMyStoreProfile } from "../../../api/storeProfileApi";
import { fetchMyProducts } from "../../../api/storeApi";

export function useStoreProfileData() {
  return useQuery({
    queryKey: useAccountQueryKey(["merchant-store-profile-data"]),
    queryFn: async () => {
      const [areas, store, products] = await Promise.all([
        fetchAreas(),
        fetchMyStoreProfile(),
        fetchMyProducts(),
      ]);
      return { areas, store, products: products || [] };
    },
    retry: false,
  });
}
