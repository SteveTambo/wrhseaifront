import { unshareProduct } from "../../api/storeApi";
import i18n from "../../i18n";
import "../../i18n/lazy";
import { accountScopedPrefixPredicate } from "../../lib/accountQueryScope";
import { queryClient } from "../../lib/queryClient";
import { selectCurrentUser } from "../../redux/authSlice";
import { store } from "../../redux/store";
import { showToast } from "../../lib/toastStore";
import { asApiError } from "../../lib/apiErrorMessage";
import type {
  Product,
  ProductsOverview,
  ProductListActionOptions,
} from "./productListActionTypes";

export default function useProductUnsharing(options: ProductListActionOptions) {
  const handleUnshare = async (
    product: Product,
    recipient: { id?: string | number; username?: string },
  ) => {
    const currentUser = selectCurrentUser(store.getState());
    const merchantOverviewPredicate = accountScopedPrefixPredicate(
      "merchant-products-overview",
      currentUser,
    );
    if (!recipient.id) return;
    const key = `${product.id}:${recipient.id}`;
    options.setUnsharingKeys((previous) => [...previous, key]);
    try {
      await unshareProduct(product.id, String(recipient.id));
      queryClient.setQueriesData<ProductsOverview>(
        { predicate: merchantOverviewPredicate },
        (overview) =>
          overview
            ? {
                ...overview,
                productsSharedByMe: overview.productsSharedByMe
                  .map((item: Product) =>
                    item.id === product.id
                      ? {
                          ...item,
                          sharedWith: (item.sharedWith || []).filter(
                            (sharedUser: { id: string | number }) =>
                              String(sharedUser.id) !== String(recipient.id),
                          ),
                        }
                      : item,
                  )
                  .filter((item: Product) => item.sharedWith?.length),
              }
            : overview,
      );
      options.setProductsSharedByMe((previous) =>
        previous
          .map((item: Product) =>
            item.id === product.id
              ? {
                  ...item,
                  sharedWith: (item.sharedWith || []).filter(
                    (sharedUser: { id: string | number }) =>
                      String(sharedUser.id) !== String(recipient.id),
                  ),
                }
              : item,
          )
          .filter((item: Product) => item.sharedWith?.length),
      );
      options.setError(null);
      showToast(
        'Sharing "' +
          (product.title || i18n.t("merchant.useProductUnsharing.product")) +
          '" with ' +
          recipient.username +
          " was removed.",
        "success",
      );
      await queryClient.invalidateQueries({
        predicate: merchantOverviewPredicate,
      });
    } catch (caught) {
      const error = asApiError(caught);
      const message =
        error?.response?.data?.message || "Could not remove product sharing.";
      options.setError(message);
      showToast(message, "error", 5000);
    } finally {
      options.setUnsharingKeys((previous) =>
        previous.filter((item) => item !== key),
      );
    }
  };

  return { handleUnshare };
}
