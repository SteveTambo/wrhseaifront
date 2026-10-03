// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { useQuery } from "@tanstack/react-query";
import { useAccountQueryKey } from "../../../lib/accountQueryScope";
import {
  fetchMyCategories,
  fetchMySubCategories,
  fetchMyProducts,
} from "../../../api/storeApi";
import { fetchMyStoreProfile } from "../../../api/storeProfileApi";

export function useProductFormReferenceData(tenantSlug) {
  return useQuery({
    queryKey: useAccountQueryKey(["product-form-reference", tenantSlug]),
    queryFn: async () => {
      const [categories, subCategories, store] = await Promise.all([
        fetchMyCategories(tenantSlug),
        fetchMySubCategories(tenantSlug),
        fetchMyStoreProfile().catch(() => null),
      ]);
      return { categories, subCategories, store };
    },
    enabled: Boolean(tenantSlug),
    retry: false,
  });
}

export function useEditableProduct(id, tenantSlug) {
  return useQuery({
    queryKey: useAccountQueryKey(["merchant-product", id, tenantSlug]),
    queryFn: async () => {
      const products = await fetchMyProducts();
      const product = products.find(
        (candidate) => String(candidate.id) === String(id),
      );
      if (!product) throw new Error("Product not found.");
      if (product.tenantSlug !== tenantSlug)
        throw new Error("You can only edit your own products.");
      return product;
    },
    enabled: Boolean(id && tenantSlug),
    retry: false,
  });
}
