import { useQuery } from "@tanstack/react-query";
import i18n from "../../../i18n";
import "../../../i18n/lazy";
import { useAccountQueryKey } from "../../../lib/accountQueryScope";
import {
  fetchMyCategories,
  fetchMySubCategories,
  fetchMyProducts,
} from "../../../api/storeApi";
import { fetchMyStoreProfile } from "../../../api/storeProfileApi";

export function useProductFormReferenceData(tenantSlug: string | undefined) {
  return useQuery({
    queryKey: useAccountQueryKey(["product-form-reference", tenantSlug]),
    queryFn: async () => {
      const [categories, subCategories, store] = await Promise.all([
        fetchMyCategories(),
        fetchMySubCategories(),
        fetchMyStoreProfile().catch(() => null),
      ]);
      return { categories, subCategories, store };
    },
    enabled: Boolean(tenantSlug),
    retry: false,
  });
}

export function useEditableProduct(
  id: string | number | undefined,
  tenantSlug: string | undefined,
) {
  return useQuery({
    queryKey: useAccountQueryKey(["merchant-product", id, tenantSlug]),
    queryFn: async () => {
      const products = await fetchMyProducts();
      const product = products.find(
        (candidate) => String(candidate.id) === String(id),
      );
      if (!product)
        throw new Error(i18n.t("merchant.useProductFormData.productNotFound"));
      if (product.tenantSlug !== tenantSlug)
        throw new Error(
          i18n.t("merchant.useProductFormData.youCanOnlyEditYour"),
        );
      return product;
    },
    enabled: Boolean(id && tenantSlug),
    retry: false,
  });
}
