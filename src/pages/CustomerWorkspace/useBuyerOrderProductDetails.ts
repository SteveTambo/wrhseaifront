import { useEffect, useMemo, useState } from "react";
import { fetchProduct, fetchStore } from "../../api/marketplaceApi";
import {
  errorStatus,
  orderDisplayProducts,
  type BuyerOrder,
  type BuyerOrderProductDetails,
} from "./customerOrders.helpers";

export function useBuyerOrderProductDetails(
  orders: BuyerOrder[],
  reload: number,
) {
  const [productDetails, setProductDetails] = useState<
    Record<number, BuyerOrderProductDetails>
  >({});
  const [productDetailsError, setProductDetailsError] = useState(false);

  const productLookupIds = useMemo(() => {
    const ids = new Set<number>();
    for (const order of orders) {
      for (const product of orderDisplayProducts(order.items)) {
        if (product.lookupDetails && product.productId !== null)
          ids.add(product.productId);
      }
    }
    return [...ids];
  }, [orders]);

  useEffect(() => {
    if (productLookupIds.length === 0) {
      setProductDetailsError(false);
      return;
    }
    const controller = new AbortController();
    let active = true;
    setProductDetailsError(false);

    void Promise.allSettled(
      productLookupIds.map(async (id) => {
        try {
          const product = await fetchProduct(id, { signal: controller.signal });
          return {
            id,
            image: product.img?.trim() || null,
            href: `/product/${id}`,
            tenantSlug: product.tenantSlug || null,
          };
        } catch (lookupError) {
          if (errorStatus(lookupError) === 404) return null;
          throw lookupError;
        }
      }),
    ).then(async (results) => {
      if (!active) return;
      let failed = false;
      const products = results.flatMap((result) => {
        if (result.status === "rejected") {
          failed = true;
          return [];
        }
        return result.value ? [result.value] : [];
      });
      const tenantSlugs = [
        ...new Set(
          products
            .map((product) => product.tenantSlug)
            .filter((slug): slug is string => Boolean(slug)),
        ),
      ];
      const storeResults = await Promise.allSettled(
        tenantSlugs.map(async (tenantSlug) => {
          try {
            const store = await fetchStore(tenantSlug);
            return { tenantSlug, storeName: store?.name || null };
          } catch (lookupError) {
            if (errorStatus(lookupError) === 404) return null;
            throw lookupError;
          }
        }),
      );
      if (!active) return;
      const storeNames = new Map<string, string | null>();
      for (const result of storeResults) {
        if (result.status === "rejected") {
          failed = true;
        } else if (result.value) {
          storeNames.set(result.value.tenantSlug, result.value.storeName);
        }
      }
      const resolved: Record<number, BuyerOrderProductDetails> = {};
      for (const product of products) {
        resolved[product.id] = {
          image: product.image,
          href: product.href,
          storeName: product.tenantSlug
            ? (storeNames.get(product.tenantSlug) ?? null)
            : null,
        };
      }
      setProductDetails((previous) => ({ ...previous, ...resolved }));
      setProductDetailsError(failed);
    });

    return () => {
      active = false;
      controller.abort();
    };
  }, [productLookupIds, reload]);

  return { productDetails, productDetailsError };
}
