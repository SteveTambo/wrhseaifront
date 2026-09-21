import { useQuery } from "@tanstack/react-query";
import { fetchAreas } from "../../../api/marketplaceApi";
import { fetchMyStoreProfile } from "../../../api/storeProfileApi";
import { fetchMyProducts } from "../../../api/storeApi";

export function useStoreProfileData() {
  return useQuery({
    queryKey: ["merchant-store-profile-data"],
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
