import { setProductPinned } from "../../api/storeApi";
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

export default function useProductPinning(options: ProductListActionOptions) {
  const handleTogglePin = async (product: Product) => {
    const currentUser = selectCurrentUser(store.getState());
    const merchantOverviewPredicate = accountScopedPrefixPredicate(
      "merchant-products-overview",
      currentUser,
    );
    if (options.pinningId !== null) return;
    const nextIsPinned = product.isPinned !== true;
    /** @param {Product[]} items @param {boolean} isPinned */
    const replacePinnedState = (items: Product[], isPinned: boolean) =>
      options.pinnedFirst(
        (items || []).map((item) =>
          item.id === product.id ? { ...item, isPinned } : item,
        ),
      );
    const updateVisibleLists = (isPinned: boolean) => {
      options.setProducts((current) =>
        replacePinnedState(current || [], isPinned),
      );
      options.setSharedProducts((current) =>
        replacePinnedState(current, isPinned),
      );
      options.setProductsSharedByMe((current) =>
        replacePinnedState(current, isPinned),
      );
      queryClient.setQueriesData<ProductsOverview>(
        { predicate: merchantOverviewPredicate },
        (overview) =>
          overview
            ? {
                ...overview,
                products: replacePinnedState(overview.products, isPinned),
                sharedProducts: replacePinnedState(
                  overview.sharedProducts,
                  isPinned,
                ),
                productsSharedByMe: replacePinnedState(
                  overview.productsSharedByMe,
                  isPinned,
                ),
              }
            : overview,
      );
    };

    options.setPinningId(product.id);
    updateVisibleLists(nextIsPinned);
    try {
      const savedProduct = await setProductPinned(product.id, {
        isPinned: nextIsPinned,
      });
      const savedIsPinned = (savedProduct?.isPinned ?? nextIsPinned) as boolean;
      updateVisibleLists(savedIsPinned);
      options.setError(null);
      showToast(
        savedIsPinned
          ? '"' +
              (product.title || i18n.t("merchant.useProductPinning.product")) +
              '" pinned to your storefront.'
          : '"' +
              (product.title || i18n.t("merchant.useProductPinning.product")) +
              '" removed from your storefront pins.',
        "success",
      );
      await queryClient.invalidateQueries({
        predicate: merchantOverviewPredicate,
      });
      await queryClient.invalidateQueries({ queryKey: ["products"] });
    } catch (caught) {
      const error = asApiError(caught);
      updateVisibleLists(!nextIsPinned);
      const message =
        error?.response?.data?.message ||
        "Could not update the storefront pin.";
      options.setError(message);
      showToast(message, "error", 5000);
    } finally {
      options.setPinningId(null);
    }
  };

  return { handleTogglePin };
}
