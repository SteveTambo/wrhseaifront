import {
  useEffect,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from "react";
import { PRODUCTS_PAGE_SIZE } from "./hooks/useProductsListData";
import { pinnedFirst } from "./productListHelpers";
import type {
  ListTab,
  ProductItem,
  ProductTabFlags,
  TeamMember,
} from "./productListTypes";
import type { useProductsListData } from "./hooks/useProductsListData";

type ProductListsData = NonNullable<
  ReturnType<typeof useProductsListData>["data"]
>;

interface Options {
  data: ProductListsData | undefined;
  search: string;
  listsSearchRef: MutableRefObject<string | null>;
  loadedMoreRef: MutableRefObject<ProductTabFlags>;
  setProducts: Dispatch<SetStateAction<ProductItem[] | null>>;
  setSharedProducts: Dispatch<SetStateAction<ProductItem[]>>;
  setProductsSharedByMe: Dispatch<SetStateAction<ProductItem[]>>;
  setTeamMembers: Dispatch<SetStateAction<TeamMember[]>>;
  setHasMore: Dispatch<SetStateAction<ProductTabFlags>>;
}

export default function useProductListSync({
  data,
  search,
  listsSearchRef,
  loadedMoreRef,
  setProducts,
  setSharedProducts,
  setProductsSharedByMe,
  setTeamMembers,
  setHasMore,
}: Options) {
  useEffect(() => {
    if (!data) return;
    if (listsSearchRef.current !== search) {
      listsSearchRef.current = search;
      loadedMoreRef.current = {
        owned: false,
        shared: false,
        sharedByMe: false,
      };
    }
    const loadedMore = loadedMoreRef.current;
    const refresh =
      (key: ListTab, fresh: ProductItem[]) =>
      (previous: ProductItem[] | null) => {
        if (!loadedMore[key] || !previous) return pinnedFirst(fresh);
        const freshIds = new Set(fresh.map((item) => item.id));
        return pinnedFirst([
          ...fresh,
          ...previous.filter((item) => !freshIds.has(item.id)),
        ]);
      };
    setProducts(refresh("owned", data.products));
    setSharedProducts(refresh("shared", data.sharedProducts));
    setProductsSharedByMe(refresh("sharedByMe", data.productsSharedByMe));
    setTeamMembers(data.teamMembers);
    setHasMore((current) => ({
      owned: loadedMore.owned
        ? current.owned
        : data.products.length === PRODUCTS_PAGE_SIZE,
      shared: loadedMore.shared
        ? current.shared
        : data.sharedProducts.length === PRODUCTS_PAGE_SIZE,
      sharedByMe: loadedMore.sharedByMe
        ? current.sharedByMe
        : data.productsSharedByMe.length === PRODUCTS_PAGE_SIZE,
    }));
  }, [
    data,
    search,
    listsSearchRef,
    loadedMoreRef,
    setProducts,
    setSharedProducts,
    setProductsSharedByMe,
    setTeamMembers,
    setHasMore,
  ]);
}
