import {
  deleteProduct,
  setProductPinned,
  shareProduct,
  unshareProduct,
} from "../../api/storeApi";
import { useAsyncAction } from "../../hooks/useAsyncAction";
import { queryClient } from "../../lib/queryClient";
import { showToast } from "../../lib/toastStore";
import { ARCHIVED_PRODUCTS_KEY } from "./ArchivedProducts";

/** @typedef {{ id: string|number, title?: string, isPinned?: boolean, isShared?: boolean, sharedWith?: {id:string|number,username?:string}[], [key:string]: any }} Product */
/** @typedef {{ userId: string|number, username?: string }} TeamMember */
/** @typedef {(value: Product[] | null | ((previous: Product[] | null) => Product[] | null)) => void} ProductListSetter */
/** @typedef {(value: Product[] | ((previous: Product[]) => Product[])) => void} ProductArraySetter */
/** @typedef {{ pendingDelete: Product|null, setPendingDelete: (value: Product|null) => void, setProducts: ProductListSetter, setProductsSharedByMe: ProductArraySetter, setError: (value: string|null) => void, pinningId: string|number|null, setPinningId: (value: string|number|null) => void, setSharedProducts: ProductArraySetter, shareTarget: Record<string,string>, sharingId: string|number|null, setSharingId: (value: string|number|null) => void, setShareSuccessId: (value: string|number|null) => void, products: Product[]|null, productsSharedByMe: Product[], teamMembers: TeamMember[], setShareTarget: (value: Record<string,string> | ((previous:Record<string,string>)=>Record<string,string>))=>void, setUnsharingKeys: (value:string[]|((previous:string[])=>string[]))=>void, pinnedFirst: (items?: Product[]) => Product[] }} ProductListActionOptions */
/** @param {ProductListActionOptions} options */
export default function useProductListActions(options) {
  const [deleteProductAction, { loading: isDeleting }] = useAsyncAction(
    async (/** @type {string|number} */ id) => {
      await deleteProduct(id);
      queryClient.setQueriesData(
        { queryKey: ["merchant-products-overview"] },
        (/** @type {any} */ overview) =>
          overview
            ? {
                ...overview,
                products: overview.products.filter(
                  (/** @type {Product} */ product) => product.id !== id,
                ),
                productsSharedByMe: overview.productsSharedByMe.filter(
                  (/** @type {Product} */ product) => product.id !== id,
                ),
              }
            : overview,
      );
      await queryClient.invalidateQueries({ queryKey: ["products"] });
      await queryClient.invalidateQueries({
        queryKey: ["merchant-products-overview"],
      });
      queryClient.invalidateQueries({ queryKey: [ARCHIVED_PRODUCTS_KEY] });
      options.setProducts((previous) =>
        (previous || []).filter((product) => product.id !== id),
      );
      options.setProductsSharedByMe((previous) =>
        previous.filter((product) => product.id !== id),
      );
      options.setPendingDelete(null);
    },
    {
      onError: (_error, message) => {
        options.setError(message);
        options.setPendingDelete(null);
      },
    },
  );

  const handleDelete = () => {
    if (options.pendingDelete) deleteProductAction(options.pendingDelete.id);
  };

  /** @param {any} product */
  const handleTogglePin = async (product) => {
    if (options.pinningId !== null) return;
    const nextIsPinned = product.isPinned !== true;
    /** @param {Product[]} items @param {boolean} isPinned */
    const replacePinnedState = (items, isPinned) =>
      options.pinnedFirst(
        (items || []).map((item) =>
          item.id === product.id ? { ...item, isPinned } : item,
        ),
      );
    const updateVisibleLists = (/** @type {boolean} */ isPinned) => {
      options.setProducts((current) =>
        replacePinnedState(current || [], isPinned),
      );
      options.setSharedProducts((current) =>
        replacePinnedState(current, isPinned),
      );
      options.setProductsSharedByMe((current) =>
        replacePinnedState(current, isPinned),
      );
      queryClient.setQueriesData(
        { queryKey: ["merchant-products-overview"] },
        (/** @type {any} */ overview) =>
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
      const savedIsPinned = /** @type {boolean} */ (
        savedProduct?.isPinned ?? nextIsPinned
      );
      updateVisibleLists(savedIsPinned);
      options.setError(null);
      showToast(
        savedIsPinned
          ? '"' + (product.title || "Product") + '" pinned to your storefront.'
          : '"' +
              (product.title || "Product") +
              '" removed from your storefront pins.',
        "success",
      );
      await queryClient.invalidateQueries({
        queryKey: ["merchant-products-overview"],
      });
      await queryClient.invalidateQueries({ queryKey: ["products"] });
    } catch (caught) {
      const error = /** @type {any} */ (caught);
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

  /** @param {string|number} productId */
  const handleShare = async (productId) => {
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
          .findAll({ queryKey: ["merchant-products-overview"] })
          .forEach(({ queryKey }) => {
            const term =
              typeof queryKey[1] === "string" ? queryKey[1].toLowerCase() : "";
            if (term && !outgoingShare.title?.toLowerCase().includes(term))
              return;
            queryClient.setQueryData(queryKey, (/** @type {any} */ overview) =>
              overview
                ? {
                    ...overview,
                    productsSharedByMe: [
                      outgoingShare,
                      ...overview.productsSharedByMe.filter(
                        (/** @type {Product} */ item) => item.id !== productId,
                      ),
                    ],
                  }
                : overview,
            );
          });
      }
      await queryClient.invalidateQueries({
        queryKey: ["merchant-products-overview"],
      });
      options.setShareTarget((previous) => ({ ...previous, [productId]: "" }));
      options.setShareSuccessId(productId);
      showToast(
        teammate?.username
          ? '"' +
              (product?.title || "Product") +
              '" shared with ' +
              teammate.username +
              "."
          : "Product shared successfully.",
        "success",
      );
      window.setTimeout(() => options.setShareSuccessId(null), 700);
    } catch (caught) {
      const error = /** @type {any} */ (caught);
      const message =
        error?.response?.data?.message || "Could not share that product.";
      options.setError(message);
      showToast(message, "error", 5000);
    } finally {
      options.setSharingId(null);
    }
  };

  /** @param {any} product @param {{id?: string|number, username?: string}} recipient */
  const handleUnshare = async (product, recipient) => {
    if (!recipient.id) return;
    const key = `${product.id}:${recipient.id}`;
    options.setUnsharingKeys((previous) => [...previous, key]);
    try {
      await unshareProduct(product.id, String(recipient.id));
      queryClient.setQueriesData(
        { queryKey: ["merchant-products-overview"] },
        (/** @type {any} */ overview) =>
          overview
            ? {
                ...overview,
                productsSharedByMe: overview.productsSharedByMe
                  .map((/** @type {Product} */ item) =>
                    item.id === product.id
                      ? {
                          ...item,
                          sharedWith: (item.sharedWith || []).filter(
                            (/** @type {{id:string|number}} */ sharedUser) =>
                              String(sharedUser.id) !== String(recipient.id),
                          ),
                        }
                      : item,
                  )
                  .filter(
                    (/** @type {Product} */ item) => item.sharedWith?.length,
                  ),
              }
            : overview,
      );
      options.setProductsSharedByMe((previous) =>
        previous
          .map((/** @type {Product} */ item) =>
            item.id === product.id
              ? {
                  ...item,
                  sharedWith: (item.sharedWith || []).filter(
                    (/** @type {{id:string|number}} */ sharedUser) =>
                      String(sharedUser.id) !== String(recipient.id),
                  ),
                }
              : item,
          )
          .filter((/** @type {Product} */ item) => item.sharedWith?.length),
      );
      options.setError(null);
      showToast(
        'Sharing "' +
          (product.title || "Product") +
          '" with ' +
          recipient.username +
          " was removed.",
        "success",
      );
      await queryClient.invalidateQueries({
        queryKey: ["merchant-products-overview"],
      });
    } catch (caught) {
      const error = /** @type {any} */ (caught);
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

  return {
    handleDelete,
    handleTogglePin,
    handleShare,
    handleUnshare,
    isDeleting,
  };
}
