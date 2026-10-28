import { useQuery } from "@tanstack/react-query";
import { useAccountQueryKey } from "../../../lib/accountQueryScope";
import { fetchAreas } from "../../../api/marketplaceApi";
import { fetchMyStoreProfile } from "../../../api/storeProfileApi";
import { fetchArchivedProducts, fetchMyProducts } from "../../../api/storeApi";

export function useStoreProfileData() {
  return useQuery({
    queryKey: useAccountQueryKey(["merchant-store-profile-data"]),
    queryFn: async () => {
      const [areas, store, products, archivedProducts] = await Promise.all([
        fetchAreas(),
        fetchMyStoreProfile(),
        fetchMyProducts(),
        fetchArchivedProducts(),
      ]);
      return {
        areas,
        store,
        products: [...(products || []), ...(archivedProducts || [])],
      };
    },
    retry: false,
  });
}
