import { shareProduct } from "../../api/storeApi";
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

export default function useProductSharing(options: ProductListActionOptions) {
  /** @param {string|number} productId */
  const handleShare = async (productId: string | number) => {
    const currentUser = selectCurrentUser(store.getState());
    const merchantOverviewPredicate = accountScopedPrefixPredicate(
      "merchant-products-overview",
      currentUser,
    );
    const userId = options.shareTarget[productId];
    if (!userId || options.sharingId !== null) return;
    const product = (options.products || []).find(
      (item) => item.id === productId,
    );
    const teammate = options.teamMembers.find(
      (member) => member.userId === userId,
    );
    options.setSharingId(productId);
    options.setShareSuccessId(null);
    try {
      await shareProduct(productId, userId);
      options.setError(null);
      if (product) {
        const outgoingShare = {
          ...product,
          sharedWith: [
            ...(options.productsSharedByMe.find((item) => item.id === productId)
              ?.sharedWith || []),
            {
              id: teammate?.userId || userId,
              username: teammate?.username || "A teammate",
            },
          ],
          isShared: true,
        };
        options.setProductsSharedByMe((previous) => [
          outgoingShare,
          ...previous.filter((item) => item.id !== productId),
        ]);
        queryClient
          .getQueryCache()
          .findAll({ predicate: merchantOverviewPredicate })
          .forEach(({ queryKey }) => {
            const term =
              typeof queryKey[1] === "string" ? queryKey[1].toLowerCase() : "";
            if (term && !outgoingShare.title?.toLowerCase().includes(term))
              return;
            queryClient.setQueryData<ProductsOverview>(queryKey, (overview) =>
              overview
                ? {
                    ...overview,
                    productsSharedByMe: [
                      outgoingShare,
                      ...overview.productsSharedByMe.filter(
                        (item: Product) => item.id !== productId,
                      ),
                    ],
                  }
                : overview,
            );
          });
      }
      await queryClient.invalidateQueries({
        predicate: merchantOverviewPredicate,
      });
      options.setShareTarget((previous) => ({ ...previous, [productId]: "" }));
      options.setShareSuccessId(productId);
      showToast(
        teammate?.username
          ? '"' +
              (product?.title || i18n.t("merchant.useProductSharing.product")) +
              '" shared with ' +
              teammate.username +
              "."
          : i18n.t("merchant.useProductSharing.productSharedSuccessfully"),
        "success",
      );
      window.setTimeout(() => options.setShareSuccessId(null), 700);
    } catch (caught) {
      const error = asApiError(caught);
      const message =
        error?.response?.data?.message || "Could not share that product.";
      options.setError(message);
      showToast(message, "error", 5000);
    } finally {
      options.setSharingId(null);
    }
  };
  return { handleShare };
}
