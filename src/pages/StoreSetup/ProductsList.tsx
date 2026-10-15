import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Alert } from "@mui/material";
import PanelSkeleton from "../../components/PanelSkeleton/PanelSkeleton";
import {
  fetchMyProducts,
  fetchSharedProducts,
  fetchProductsSharedByMe,
} from "../../api/storeApi";
import ConfirmDialog from "../../components/ConfirmDialog/ConfirmDialog";
import {
  PRODUCTS_PAGE_SIZE,
  useProductsListData,
} from "./hooks/useProductsListData";
import { ProductsTable } from "./ProductsListViews";
import { SharedProductsByMe } from "./SharedProductsByMe";
import ArchivedProducts from "./ArchivedProducts";
import useProductListActions from "./useProductListActions";
import ProductsListTabs from "./ProductsListTabs";
import { apiErrorMessage } from "../../lib/apiErrorMessage";
import type {
  ListTab,
  ProductItem,
  ProductTab,
  ProductTabFlags,
  TeamMember,
} from "./productListTypes";
import "./ProductsList.scss";

function filterProductItems(items: ProductItem[], search: string) {
  const query = search.trim().toLowerCase();
  return query
    ? items.filter((item) => item.title?.toLowerCase().includes(query))
    : items;
}

// Same toolbar and table as Orders and Tickets; Products-only styling is
// in ProductsList.scss under .storeSetupProducts.
const pinnedFirst = (items: ProductItem[] = []) =>
  [...items].sort(
    (left, right) =>
      Number(right?.isPinned === true) - Number(left?.isPinned === true),
  );

function ProductsListHeader() {
  return (
    <div className="storeSetupPanelHeader">
      <h2>Products</h2>
      <Link to="/account/store/products/new" className="storeSetupProductsAdd">
        <svg
          width="14"
          height="14"
          viewBox="0 0 14 14"
          fill="none"
          aria-hidden="true"
          focusable="false"
        >
          <path
            d="M7 1.5v11M1.5 7h11"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
        Add product
      </Link>
    </div>
  );
}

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
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const searchRef = useRef("");
  const [hasMore, setHasMore] = useState<ProductTabFlags>({
    owned: false,
    shared: false,
    sharedByMe: false,
  });
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    const timeout = window.setTimeout(
      () => setDebouncedSearch(search.trim()),
      300,
    );
    return () => window.clearTimeout(timeout);
  }, [search]);

  useEffect(() => {
    searchRef.current = debouncedSearch;
  }, [debouncedSearch]);

  const tabRefs = useRef<Record<ProductTab, HTMLButtonElement | null>>({
    owned: null,
    shared: null,
    sharedByMe: null,
    archived: null,
  });

  useEffect(() => {
    const activeTab = tabRefs.current[tab];
    if (typeof activeTab?.scrollIntoView === "function") {
      activeTab.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }, [tab]);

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

  useEffect(() => {
    if (!productsDataQuery.data) return;
    const data = productsDataQuery.data;
    if (listsSearchRef.current !== debouncedSearch) {
      listsSearchRef.current = debouncedSearch;
      loadedMoreRef.current = {
        owned: false,
        shared: false,
        sharedByMe: false,
      };
    }
    const loadedMore = loadedMoreRef.current;
    // Fresh first page, then the loaded-more rows it doesn't already have.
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
  }, [productsDataQuery.data, debouncedSearch]);

  const handleLoadMore = async () => {
    if (tab === "archived" || loadingMore || !hasMore[tab]) return;
    const list: ProductItem[] | null =
      tab === "owned"
        ? products
        : tab === "shared"
          ? sharedProducts
          : productsSharedByMe;
    const last = list?.at(-1);
    const cursor: string | number | undefined =
      tab === "shared" ? last?.shareCursor : last?.id;
    if (!cursor) return;
    const requestedSearch = debouncedSearch;
    setLoadingMore(true);
    try {
      const params = {
        pageSize: PRODUCTS_PAGE_SIZE,
        cursor,
        search: requestedSearch,
      };
      const next = await (tab === "owned"
        ? fetchMyProducts(params)
        : tab === "shared"
          ? fetchSharedProducts(params)
          : fetchProductsSharedByMe(params));
      if (searchRef.current !== requestedSearch) return;
      loadedMoreRef.current = { ...loadedMoreRef.current, [tab]: true };
      setError(null);
      const append = (previous: ProductItem[] | null) => {
        const currentItems = previous || [];
        const seen = new Set(currentItems.map((item) => item.id));
        return pinnedFirst([
          ...currentItems,
          ...next.filter((item) => !seen.has(item.id)),
        ]);
      };
      if (tab === "owned") setProducts(append);
      else if (tab === "shared") setSharedProducts(append);
      else setProductsSharedByMe(append);
      setHasMore((current) => ({
        ...current,
        [tab]: next.length === PRODUCTS_PAGE_SIZE,
      }));
    } catch (err) {
      setError(apiErrorMessage(err, "Could not load more products."));
    } finally {
      setLoadingMore(false);
    }
  };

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

  const renderTable = (
    items: ProductItem[],
    mode: "owned" | "shared" = "owned",
  ) => (
    <ProductsTable
      items={items}
      mode={mode}
      search={search}
      settledSearch={debouncedSearch}
      tab={tab}
      shareSuccessId={shareSuccessId}
      pinningId={pinningId}
      handleTogglePin={handleTogglePin}
      isDeleting={isDeleting}
      pendingDelete={pendingDelete}
      setPendingDelete={setPendingDelete}
      shareTarget={shareTarget}
      setShareTarget={setShareTarget}
      teamMembers={teamMembers}
      sharingId={sharingId}
      handleShare={handleShare}
    />
  );

  const renderSharedByMe = (items: ProductItem[]) => (
    <SharedProductsByMe
      items={items}
      tab={tab}
      search={search}
      settledSearch={debouncedSearch}
      unsharingKeys={unsharingKeys}
      handleUnshare={handleUnshare}
    />
  );

  // Filter the visible page immediately while the debounced server search
  // loads matching results from the rest of the catalogue.
  const filteredOwned = useMemo(
    () => filterProductItems(products || [], search),
    [products, search],
  );
  const filteredShared = useMemo(
    () => filterProductItems(sharedProducts, search),
    [sharedProducts, search],
  );
  const filteredSharedByMe = useMemo(
    () => filterProductItems(productsSharedByMe, search),
    [productsSharedByMe, search],
  );

  return (
    <div className="storeSetupPanel storeSetupProducts">
      <ProductsListHeader />

      <ProductsListTabs tab={tab} setTab={setTab} tabRefs={tabRefs} />

      {(error || loadError) && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error || loadError}{" "}
          {loadError && (
            <button
              type="button"
              onClick={() => productsDataQuery.refetch()}
              disabled={productsDataQuery.isFetching}
            >
              {productsDataQuery.isFetching ? "Retrying…" : "Retry"}
            </button>
          )}
        </Alert>
      )}

      {products !== null && tab !== "archived" && (
        <div className="storeSetupListToolbar">
          <input
            type="search"
            className="storeSetupSearch storeSetupSearch--soft"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by product title"
            aria-label="Search products"
          />
        </div>
      )}

      {tab === "archived" ? (
        <ArchivedProducts />
      ) : failedTab ? null : products === null ? (
        !error && <PanelSkeleton />
      ) : tab === "owned" ? (
        renderTable(filteredOwned, "owned")
      ) : tab === "shared" ? (
        renderTable(filteredShared, "shared")
      ) : (
        renderSharedByMe(filteredSharedByMe)
      )}

      {!failedTab &&
        products !== null &&
        tab !== "archived" &&
        hasMore[tab] && (
          <button
            type="button"
            className="storeSetupLoadMore"
            onClick={handleLoadMore}
            disabled={loadingMore}
          >
            {loadingMore ? "Loading…" : "Load more products"}
          </button>
        )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Archive this product?"
        message={
          pendingDelete?.title
            ? `"${pendingDelete.title}" will be hidden from your storefront. Existing orders and tickets are kept, and buyers who already paid can still use them.`
            : "This product will be hidden from your storefront. Existing orders and tickets are kept, and buyers who already paid can still use them."
        }
        confirmLabel="Archive product"
        busy={isDeleting}
        onConfirm={handleDelete}
        onClose={() => setPendingDelete(null)}
      />
    </div>
  );
};

export default ProductsList;
