// @ts-nocheck
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Alert } from "@mui/material";
import PanelSkeleton from "../../components/PanelSkeleton/PanelSkeleton";
import {
  deleteProduct,
  fetchMyProducts,
  fetchSharedProducts,
  fetchProductsSharedByMe,
  setProductPinned,
  shareProduct,
  unshareProduct,
} from "../../api/storeApi";
import ConfirmDialog from "../../components/ConfirmDialog/ConfirmDialog";
import { queryClient } from "../../lib/queryClient";
import { showToast } from "../../lib/toastStore";
import { useAsyncAction } from "../../hooks/useAsyncAction";
import {
  PRODUCTS_PAGE_SIZE,
  useProductsListData,
} from "./hooks/useProductsListData";
import { ProductsTable } from "./ProductsListViews";
import { SharedProductsByMe } from "./SharedProductsByMe";
import ArchivedProducts, { ARCHIVED_PRODUCTS_KEY } from "./ArchivedProducts";
import "./ProductsList.scss";

// Icons for the three view tabs.
const TAB_ICONS = {
  owned: (
    <svg
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="1.5"
        y="1.5"
        width="5"
        height="5"
        rx="1.2"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <rect
        x="7.5"
        y="1.5"
        width="5"
        height="5"
        rx="1.2"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <rect
        x="1.5"
        y="7.5"
        width="5"
        height="5"
        rx="1.2"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <rect
        x="7.5"
        y="7.5"
        width="5"
        height="5"
        rx="1.2"
        stroke="currentColor"
        strokeWidth="1.4"
      />
    </svg>
  ),
  shared: (
    <svg
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M7 1.5v7M7 8.5 4 5.5M7 8.5l3-3"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M2 9.5v1.8c0 .66.54 1.2 1.2 1.2h7.6c.66 0 1.2-.54 1.2-1.2V9.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  ),
  sharedByMe: (
    <svg
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M7 8.5v-7M7 1.5 4 4.5M7 1.5l3 3"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M2 9.5v1.8c0 .66.54 1.2 1.2 1.2h7.6c.66 0 1.2-.54 1.2-1.2V9.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  ),
};

TAB_ICONS.archived = (
  <svg
    width="14"
    height="14"
    viewBox="0 0 14 14"
    fill="none"
    aria-hidden="true"
  >
    <rect
      x="1.5"
      y="2"
      width="11"
      height="3"
      rx="0.8"
      stroke="currentColor"
      strokeWidth="1.4"
    />
    <path
      d="M2.5 5v6a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1V5M5.5 8h3"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
    />
  </svg>
);

const TABS = [
  { key: "owned", label: "Products" },
  { key: "shared", label: "Shared with me" },
  { key: "sharedByMe", label: "Products I shared" },
  { key: "archived", label: "Archived" },
];

// Same toolbar and table as Orders and Tickets; Products-only styling is
// in ProductsList.scss under .storeSetupProducts.
const pinnedFirst = (items = []) =>
  [...items].sort(
    (left, right) =>
      Number(right?.isPinned === true) - Number(left?.isPinned === true),
  );

const ProductsList = () => {
  const [tab, setTab] = useState("owned");
  const [products, setProducts] = useState(null);
  const [sharedProducts, setSharedProducts] = useState([]);
  const [productsSharedByMe, setProductsSharedByMe] = useState([]);
  const [teamMembers, setTeamMembers] = useState([]);
  const [error, setError] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [shareTarget, setShareTarget] = useState({});
  const [sharingId, setSharingId] = useState(null);
  const [unsharingKeys, setUnsharingKeys] = useState([]);
  const [shareSuccessId, setShareSuccessId] = useState(null);
  const [pinningId, setPinningId] = useState(null);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const searchRef = useRef("");
  const [hasMore, setHasMore] = useState({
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

  const tabRefs = useRef({});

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
  const listsSearchRef = useRef(null);
  const loadedMoreRef = useRef({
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
    const refresh = (key, fresh) => (previous) => {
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
    if (loadingMore || !hasMore[tab]) return;
    const list =
      tab === "owned"
        ? products
        : tab === "shared"
          ? sharedProducts
          : productsSharedByMe;
    const last = list?.at(-1);
    const cursor = tab === "shared" ? last?.shareCursor : last?.id;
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
      const append = (previous) => {
        const seen = new Set(previous.map((item) => item.id));
        return pinnedFirst([
          ...previous,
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
      setError(err?.response?.data?.message || "Could not load more products.");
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

  const [deleteProductAction, { loading: isDeleting }] = useAsyncAction(
    async (id) => {
      await deleteProduct(id);
      queryClient.setQueriesData(
        { queryKey: ["merchant-products-overview"] },
        (overview) =>
          overview
            ? {
                ...overview,
                products: overview.products.filter((p) => p.id !== id),
                productsSharedByMe: overview.productsSharedByMe.filter(
                  (p) => p.id !== id,
                ),
              }
            : overview,
      );
      await queryClient.invalidateQueries({ queryKey: ["products"] });
      await queryClient.invalidateQueries({
        queryKey: ["merchant-products-overview"],
      });
      queryClient.invalidateQueries({ queryKey: [ARCHIVED_PRODUCTS_KEY] });
      setProducts((prev) => prev.filter((p) => p.id !== id));
      // Also drop it here: once "Load more" has run on that tab, the refresh
      // above keeps previously loaded rows, including this deleted one.
      setProductsSharedByMe((prev) => prev.filter((p) => p.id !== id));
      setPendingDelete(null);
    },
    {
      onError: (_err, msg) => {
        setError(msg);
        setPendingDelete(null);
      },
    },
  );

  const handleDelete = () => {
    if (!pendingDelete) return;
    deleteProductAction(pendingDelete.id);
  };

  const handleTogglePin = async (product) => {
    if (pinningId !== null) return;

    const nextIsPinned = product.isPinned !== true;
    const replacePinnedState = (items, isPinned) =>
      pinnedFirst(
        (items || []).map((item) =>
          item.id === product.id ? { ...item, isPinned } : item,
        ),
      );
    const updateVisibleLists = (isPinned) => {
      setProducts((current) => replacePinnedState(current, isPinned));
      setSharedProducts((current) => replacePinnedState(current, isPinned));
      setProductsSharedByMe((current) => replacePinnedState(current, isPinned));
      queryClient.setQueriesData(
        { queryKey: ["merchant-products-overview"] },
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

    setPinningId(product.id);
    updateVisibleLists(nextIsPinned);

    try {
      const savedProduct = await setProductPinned(product.id, {
        isPinned: nextIsPinned,
      });
      const savedIsPinned = savedProduct?.isPinned ?? nextIsPinned;
      updateVisibleLists(savedIsPinned);
      setError(null);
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
    } catch (err) {
      updateVisibleLists(!nextIsPinned);
      const message =
        err?.response?.data?.message || "Could not update the storefront pin.";
      setError(message);
      showToast(message, "error", 5000);
    } finally {
      setPinningId(null);
    }
  };

  const handleShare = async (productId) => {
    const userId = shareTarget[productId];
    if (!userId || sharingId !== null) return;

    const product = (products || []).find((item) => item.id === productId);
    const teammate = teamMembers.find((member) => member.userId === userId);
    setSharingId(productId);
    setShareSuccessId(null);

    try {
      await shareProduct(productId, userId);
      setError(null);

      // The POST is the source of truth. Do not make a second GET request
      // here: if the follow-up read fails, the old implementation reported
      // an error even though the share had already been saved successfully.
      if (product) {
        const outgoingShare = {
          ...product,
          sharedWith: [
            ...(productsSharedByMe.find((item) => item.id === productId)
              ?.sharedWith || []),
            {
              id: teammate?.userId || userId,
              username: teammate?.username || "A teammate",
            },
          ],
          isShared: true,
        };

        setProductsSharedByMe((prev) => [
          outgoingShare,
          ...prev.filter((item) => item.id !== productId),
        ]);
        queryClient
          .getQueryCache()
          .findAll({ queryKey: ["merchant-products-overview"] })
          .forEach(({ queryKey }) => {
            const term =
              typeof queryKey[1] === "string" ? queryKey[1].toLowerCase() : "";
            if (term && !outgoingShare.title?.toLowerCase().includes(term))
              return;
            queryClient.setQueryData(queryKey, (overview) =>
              overview
                ? {
                    ...overview,
                    productsSharedByMe: [
                      outgoingShare,
                      ...overview.productsSharedByMe.filter(
                        (item) => item.id !== productId,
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

      setShareTarget((prev) => ({ ...prev, [productId]: "" }));
      setShareSuccessId(productId);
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
      window.setTimeout(() => setShareSuccessId(null), 700);
    } catch (err) {
      const message =
        err?.response?.data?.message || "Could not share that product.";
      setError(message);
      showToast(message, "error", 5000);
    } finally {
      setSharingId(null);
    }
  };

  const handleUnshare = async (product, recipient) => {
    if (!recipient.id) return;
    const key = `${product.id}:${recipient.id}`;
    setUnsharingKeys((prev) => [...prev, key]);

    try {
      await unshareProduct(product.id, recipient.id);
      queryClient.setQueriesData(
        { queryKey: ["merchant-products-overview"] },
        (overview) =>
          overview
            ? {
                ...overview,
                productsSharedByMe: overview.productsSharedByMe
                  .map((item) =>
                    item.id === product.id
                      ? {
                          ...item,
                          sharedWith: (item.sharedWith || []).filter(
                            (sharedUser) =>
                              String(sharedUser.id) !== String(recipient.id),
                          ),
                        }
                      : item,
                  )
                  .filter((item) => item.sharedWith?.length),
              }
            : overview,
      );
      setProductsSharedByMe((prev) =>
        prev
          .map((item) =>
            item.id === product.id
              ? {
                  ...item,
                  sharedWith: (item.sharedWith || []).filter(
                    (sharedUser) =>
                      String(sharedUser.id) !== String(recipient.id),
                  ),
                }
              : item,
          )
          .filter((item) => item.sharedWith?.length),
      );
      setError(null);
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
    } catch (err) {
      const message =
        err?.response?.data?.message || "Could not remove product sharing.";
      setError(message);
      showToast(message, "error", 5000);
    } finally {
      setUnsharingKeys((prev) => prev.filter((item) => item !== key));
    }
  };

  const renderTable = (items, mode = "owned") => (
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

  const renderSharedByMe = (items) => (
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
  const filteredOwned = useMemo(() => {
    const list = products || [];
    const q = search.trim().toLowerCase();
    return q ? list.filter((p) => p.title?.toLowerCase().includes(q)) : list;
  }, [products, search]);

  const filteredShared = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q
      ? sharedProducts.filter((p) => p.title?.toLowerCase().includes(q))
      : sharedProducts;
  }, [sharedProducts, search]);

  const filteredSharedByMe = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q
      ? productsSharedByMe.filter((p) => p.title?.toLowerCase().includes(q))
      : productsSharedByMe;
  }, [productsSharedByMe, search]);

  return (
    <div className="storeSetupPanel storeSetupProducts">
      <div className="storeSetupPanelHeader">
        <h2>Products</h2>
        <Link
          to="/account/store/products/new"
          className="storeSetupProductsAdd"
        >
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

      <div
        className="ticketFilters storeSetupSegmented"
        aria-label="Product view"
      >
        {TABS.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            ref={(el) => {
              tabRefs.current[key] = el;
            }}
            className={tab === key ? "isActive" : ""}
            aria-pressed={tab === key}
            onClick={() => setTab(key)}
          >
            <span className="storeSetupSegmentedIcon">{TAB_ICONS[key]}</span>
            {label}
          </button>
        ))}
      </div>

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

      {!failedTab && products !== null && hasMore[tab] && (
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
