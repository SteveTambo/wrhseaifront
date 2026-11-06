import { deleteProduct } from "../../api/storeApi";
import { useAsyncAction } from "../../hooks/useAsyncAction";
import { accountScopedQueryKey } from "../../lib/accountQueryScope";
import { queryClient } from "../../lib/queryClient";
import { store } from "../../redux/store";
import { selectCurrentUser } from "../../redux/authSlice";
import { ARCHIVED_PRODUCTS_KEY } from "./ArchivedProducts";
import type {
  Product,
  ProductsOverview,
  ProductListActionOptions,
} from "./productListActionTypes";

export default function useProductDeletion(options: ProductListActionOptions) {
  const [deleteProductAction, { loading: isDeleting }] = useAsyncAction(
    async (id: string | number) => {
      await deleteProduct(id);
      queryClient.setQueriesData<ProductsOverview>(
        { queryKey: ["merchant-products-overview"] },
        (overview) =>
          overview
            ? {
                ...overview,
                products: overview.products.filter(
                  (product: Product) => product.id !== id,
                ),
                productsSharedByMe: overview.productsSharedByMe.filter(
                  (product: Product) => product.id !== id,
                ),
              }
            : overview,
      );
      await queryClient.invalidateQueries({ queryKey: ["products"] });
      await queryClient.invalidateQueries({
        queryKey: ["merchant-products-overview"],
      });
      const currentUser = selectCurrentUser(store.getState());
      await queryClient.invalidateQueries({
        queryKey: accountScopedQueryKey(currentUser, [ARCHIVED_PRODUCTS_KEY]),
      });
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

  return { handleDelete, isDeleting };
}
