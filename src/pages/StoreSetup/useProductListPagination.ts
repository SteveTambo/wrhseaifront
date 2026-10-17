import {
  useState,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from "react";
import {
  fetchMyProducts,
  fetchSharedProducts,
  fetchProductsSharedByMe,
} from "../../api/storeApi";
import { apiErrorMessage } from "../../lib/apiErrorMessage";
import { pinnedFirst } from "./productListHelpers";
import { PRODUCTS_PAGE_SIZE } from "./hooks/useProductsListData";
import type {
  ListTab,
  ProductItem,
  ProductTab,
  ProductTabFlags,
} from "./productListTypes";

interface Options {
  tab: ProductTab;
  debouncedSearch: string;
  products: ProductItem[] | null;
  sharedProducts: ProductItem[];
  productsSharedByMe: ProductItem[];
  hasMore: ProductTabFlags;
  setProducts: Dispatch<SetStateAction<ProductItem[] | null>>;
  setSharedProducts: Dispatch<SetStateAction<ProductItem[]>>;
  setProductsSharedByMe: Dispatch<SetStateAction<ProductItem[]>>;
  setHasMore: Dispatch<SetStateAction<ProductTabFlags>>;
  setError: Dispatch<SetStateAction<string | null>>;
  loadedMoreRef: MutableRefObject<ProductTabFlags>;
  searchRef: MutableRefObject<string>;
}

export default function useProductListPagination({
  tab,
  debouncedSearch,
  products,
  sharedProducts,
  productsSharedByMe,
  hasMore,
  setProducts,
  setSharedProducts,
  setProductsSharedByMe,
  setHasMore,
  setError,
  loadedMoreRef,
  searchRef,
}: Options) {
  const [loadingMore, setLoadingMore] = useState(false);

  const handleLoadMore = async () => {
    const listTab: ListTab | null =
      tab === "owned" || tab === "shared" || tab === "sharedByMe" ? tab : null;
    if (!listTab || loadingMore || !hasMore[listTab]) return;
    const list: ProductItem[] | null =
      listTab === "owned"
        ? products
        : listTab === "shared"
          ? sharedProducts
          : productsSharedByMe;
    const last = list?.at(-1);
    const cursor: string | number | undefined =
      listTab === "shared" ? last?.shareCursor : last?.id;
    if (!cursor) return;
    const requestedSearch = debouncedSearch;
    setLoadingMore(true);
    try {
      const params = {
        pageSize: PRODUCTS_PAGE_SIZE,
        cursor,
        search: requestedSearch,
      };
      const next = await (listTab === "owned"
        ? fetchMyProducts({ ...params, status: "published" })
        : listTab === "shared"
          ? fetchSharedProducts(params)
          : fetchProductsSharedByMe(params));
      if (searchRef.current !== requestedSearch) return;
      loadedMoreRef.current = { ...loadedMoreRef.current, [listTab]: true };
      setError(null);
      const append = (previous: ProductItem[] | null) => {
        const currentItems = previous || [];
        const seen = new Set(currentItems.map((item) => item.id));
        return pinnedFirst([
          ...currentItems,
          ...next.filter((item) => !seen.has(item.id)),
        ]);
      };
      if (listTab === "owned") setProducts(append);
      else if (listTab === "shared") setSharedProducts(append);
      else setProductsSharedByMe(append);
      setHasMore((current) => ({
        ...current,
        [listTab]: next.length === PRODUCTS_PAGE_SIZE,
      }));
    } catch (err) {
      setError(apiErrorMessage(err, "Could not load more products."));
    } finally {
      setLoadingMore(false);
    }
  };

  return { loadingMore, handleLoadMore };
}
