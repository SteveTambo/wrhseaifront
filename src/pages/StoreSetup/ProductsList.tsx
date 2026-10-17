import { useRef, useState } from "react";
import { useProductsListData } from "./hooks/useProductsListData";
import useProductListActions from "./useProductListActions";
import { pinnedFirst } from "./productListHelpers";
import useProductListPagination from "./useProductListPagination";
import useProductListSync from "./useProductListSync";
import useProductListPresentation from "./useProductListPresentation";
import useProductListSearch from "./useProductListSearch";
import useProductListTabRefs from "./useProductListTabRefs";
import ProductsListContent from "./ProductsListContent";
import type {
  ProductItem,
  ProductTab,
  ProductTabFlags,
  TeamMember,
} from "./productListTypes";
import "./ProductsList.scss";

const ProductsList = () => {
  const [tab, setTab] = useState<ProductTab>("owned");
  const [products, setProducts] = useState<ProductItem[] | null>(null);
  const [sharedProducts, setSharedProducts] = useState<ProductItem[]>([]);
  const [productsSharedByMe, setProductsSharedByMe] = useState<ProductItem[]>(
    [],
  );
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ProductItem | null>(null);
  const [shareTarget, setShareTarget] = useState<Record<string, string>>({});
  const [sharingId, setSharingId] = useState<string | number | null>(null);
  const [unsharingKeys, setUnsharingKeys] = useState<string[]>([]);
  const [shareSuccessId, setShareSuccessId] = useState<string | number | null>(
    null,
  );
  const [pinningId, setPinningId] = useState<string | number | null>(null);
  const { search, setSearch, debouncedSearch, searchRef } =
    useProductListSearch();
  const [hasMore, setHasMore] = useState<ProductTabFlags>({
    owned: false,
    shared: false,
    sharedByMe: false,
  });
  const tabRefs = useProductListTabRefs(tab);

  const productsDataQuery = useProductsListData(debouncedSearch);

  // The search the lists below were loaded for, and which tabs have pages
  // added by "Load more". The overview query only holds the first page, and
  // pinning, sharing and deleting all refresh it; replacing the lists with it
  // dropped every page the merchant had loaded since.
  const listsSearchRef = useRef<string | null>(null);
  const loadedMoreRef = useRef<ProductTabFlags>({
    owned: false,
    shared: false,
    sharedByMe: false,
  });
  const { loadingMore, handleLoadMore } = useProductListPagination({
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
  });

  useProductListSync({
    data: productsDataQuery.data,
    search: debouncedSearch,
    listsSearchRef,
    loadedMoreRef,
    setProducts,
    setSharedProducts,
    setProductsSharedByMe,
    setTeamMembers,
    setHasMore,
  });

  const failedTab =
    (tab === "owned" && productsDataQuery.data?.ownedFailed) ||
    (tab === "shared" && productsDataQuery.data?.sharedFailed) ||
    (tab === "sharedByMe" && productsDataQuery.data?.sharedByMeFailed);
  const loadError = failedTab
    ? tab === "owned"
      ? "Could not load your products."
      : tab === "shared"
        ? "Could not load products shared with you."
        : "Could not load products you shared."
    : tab === "owned" && productsDataQuery.data?.teamFailed
      ? "Could not load team members. Sharing is unavailable right now."
      : null;

  const {
    handleDelete,
    handleTogglePin,
    handleShare,
    handleUnshare,
    isDeleting,
  } = useProductListActions({
    pendingDelete,
    setPendingDelete,
    setProducts,
    setProductsSharedByMe,
    setError,
    pinningId,
    setPinningId,
    setSharedProducts,
    shareTarget,
    sharingId,
    setSharingId,
    setShareSuccessId,
    products,
    productsSharedByMe,
    teamMembers,
    setShareTarget,
    setUnsharingKeys,
    pinnedFirst,
  });

  const { renderTable, filteredOwned, filteredShared, sharedByMeContent } =
    useProductListPresentation({
      products,
      sharedProducts,
      productsSharedByMe,
      search,
      debouncedSearch,
      tab,
      shareSuccessId,
      pinningId,
      handleTogglePin,
      isDeleting,
      pendingDelete,
      setPendingDelete,
      shareTarget,
      setShareTarget,
      teamMembers,
      sharingId,
      handleShare,
      unsharingKeys,
      handleUnshare,
    });

  return (
    <ProductsListContent
      tab={tab}
      setTab={setTab}
      tabRefs={tabRefs}
      error={error}
      loadError={loadError}
      onRetry={() => productsDataQuery.refetch()}
      isFetching={productsDataQuery.isFetching}
      products={products}
      search={search}
      onSearchChange={setSearch}
      debouncedSearch={debouncedSearch}
      filteredOwned={filteredOwned}
      filteredShared={filteredShared}
      renderTable={renderTable}
      sharedByMeContent={sharedByMeContent}
      failedTab={Boolean(failedTab)}
      hasMore={hasMore}
      loadingMore={loadingMore}
      onLoadMore={handleLoadMore}
      pendingDelete={pendingDelete}
      isDeleting={isDeleting}
      onDelete={handleDelete}
      onCloseDelete={() => setPendingDelete(null)}
    />
  );
};

export default ProductsList;
