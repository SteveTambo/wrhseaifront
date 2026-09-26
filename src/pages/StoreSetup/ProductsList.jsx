import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link } from "react-router-dom";
import { Alert, CircularProgress, MenuItem, Select } from "@mui/material";
import PushPinOutlinedIcon from "@mui/icons-material/PushPinOutlined";
import {
  deleteProduct,
  fetchMyProducts,
  fetchSharedProducts,
  fetchProductsSharedByMe,
  setProductPinned,
  shareProduct,
  unshareProduct,
} from "../../api/storeApi";
import { formatUsdc } from "../../lib/money";
import ConfirmDialog from "../../components/ConfirmDialog/ConfirmDialog";
import { queryClient } from "../../lib/queryClient";
import { showToast } from "../../lib/toastStore";
import { useAsyncAction } from "../../hooks/useAsyncAction";
import {
  PRODUCTS_PAGE_SIZE,
  useProductsListData,
} from "./hooks/useProductsListData";
import "./ProductsList.scss";

// Small glyphs for the segmented control — same thin currentColor stroke
// as the "+" on Add product, just enough to tell the three views apart
// at a glance instead of relying on label text alone.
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

const TABS = [
  { key: "owned", label: "Products" },
  { key: "shared", label: "Shared with me" },
  { key: "sharedByMe", label: "Products I shared" },
];

const getShareInitials = (username = "?") =>
  username
    .trim()
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase() || "?";

// Same toolbar/table language as OrdersList and TicketsList (search box,
// .storeSetupTable's responsive column rules, the fade-in on tab/search
// change), with the Products-only refinements — segmented view switch,
// quiet row actions, grouped share control — living in ProductsList.scss
// under .storeSetupProducts so the other Store Setup tabs are untouched.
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

  // Sliding pill behind the active segmented-control tab. Measured off the
  // actual button DOM nodes rather than assumed widths, since label length
  // ("Products" vs. "Products I shared") differs per tab.
  const segmentedRef = useRef(null);
  const tabRefs = useRef({});
  const [indicator, setIndicator] = useState({
    left: 0,
    width: 0,
    ready: false,
  });

  useLayoutEffect(() => {
    const btn = tabRefs.current[tab];
    const container = segmentedRef.current;
    if (!btn || !container) return;

    const containerRect = container.getBoundingClientRect();
    const buttonRect = btn.getBoundingClientRect();
    setIndicator({
      left: buttonRect.left - containerRect.left + container.scrollLeft,
      width: buttonRect.width,
      ready: true,
    });
    // Third tab can sit off-screen on a narrow phone until scrolled to —
    // bring it fully into view whenever it becomes the active one. Some test
    // environments provide a mock button without the browser DOM API, so guard
    // the call instead of assuming scrollIntoView always exists.
    if (typeof btn.scrollIntoView === "function") {
      btn.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }, [tab]);

  useEffect(() => {
    const measure = () => {
      const btn = tabRefs.current[tab];
      const container = segmentedRef.current;
      if (btn && container) {
        const containerRect = container.getBoundingClientRect();
        const buttonRect = btn.getBoundingClientRect();
        setIndicator((prev) => ({
          ...prev,
          left: buttonRect.left - containerRect.left + container.scrollLeft,
          width: buttonRect.width,
        }));
      }
    };
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [tab]);

  const productsDataQuery = useProductsListData(debouncedSearch);

  useEffect(() => {
    if (!productsDataQuery.data) return;
    const data = productsDataQuery.data;
    setProducts(pinnedFirst(data.products));
    setSharedProducts(pinnedFirst(data.sharedProducts));
    setProductsSharedByMe(pinnedFirst(data.productsSharedByMe));
    setTeamMembers(data.teamMembers);
    setHasMore({
      owned: data.products.length === PRODUCTS_PAGE_SIZE,
      shared: data.sharedProducts.length === PRODUCTS_PAGE_SIZE,
      sharedByMe: data.productsSharedByMe.length === PRODUCTS_PAGE_SIZE,
    });
  }, [productsDataQuery.data]);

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
      setProducts((prev) => prev.filter((p) => p.id !== id));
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
            const term = String(queryKey[1] || "").toLowerCase();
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

  const renderTable = (items, mode = "owned") => {
    const isSharedIncoming = mode === "shared";
    const isSharedOutgoing = mode === "sharedByMe";

    if (items.length === 0) {
      const emptyCopy = search
        ? "No products match that search."
        : isSharedIncoming
          ? "No products shared with you yet."
          : isSharedOutgoing
            ? "You haven’t shared any products yet."
            : "No products yet. Add your first one to start selling.";

      return (
        <div className="storeSetupEmptyState storeSetupFilteredContent">
          <span className="storeSetupEmptyIcon" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
              <path
                d="M4 7.2 11 3.5l7 3.7v8.6L11 19.5l-7-3.7V7.2Z"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              <path
                d="M4 7.2 11 11m0 0 7-3.8M11 11v8.5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <p className="storeSetupEmpty">{emptyCopy}</p>
          {!search && !isSharedIncoming && !isSharedOutgoing && (
            <Link
              to="/account/store/products/new"
              className="storeSetupEmptyCta"
            >
              Add product
            </Link>
          )}
        </div>
      );
    }

    return (
      <div key={`${tab}-${search}`} className="storeSetupFilteredContent">
        <table className="storeSetupTable storeSetupProductsTable">
          <thead>
            <tr>
              <th className="storeSetupThumbCol">
                <span className="storeSetupVisuallyHidden">Image</span>
              </th>
              <th className="storeSetupTitleCol">Title</th>
              <th className="storeSetupPriceCol">Price (USDC)</th>
              <th className="storeSetupQtyCol">Quantity</th>
              {!isSharedIncoming && !isSharedOutgoing && (
                <th className="storeSetupActionsCol">
                  <span className="storeSetupVisuallyHidden">Actions</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {items.map((p) => (
              <tr
                key={p.id}
                className={
                  shareSuccessId === p.id ? "storeSetupShareSuccess" : ""
                }
              >
                <td className="storeSetupThumb" data-label="">
                  <span className="storeSetupProductThumb">
                    {p.img ? (
                      <img src={p.img} alt="" loading="lazy" />
                    ) : (
                      <span className="storeSetupThumbEmpty" />
                    )}
                    {p.isPinned === true && (
                      <span
                        className="storeSetupPinnedBadge"
                        title="Pinned to storefront"
                        aria-label="Pinned to storefront"
                      >
                        <PushPinOutlinedIcon fontSize="inherit" />
                      </span>
                    )}
                  </span>
                </td>
                <td className="storeSetupTitleCol" data-label="">
                  <span className="storeSetupProductTitle" title={p.title}>
                    {p.title}
                  </span>
                  {(p.type === "featured" || p.sharedBy) && (
                    <div className="storeSetupProductMeta">
                      {p.type === "featured" && (
                        <span className="storeSetupProductTag">Featured</span>
                      )}
                      {p.sharedBy && <span>Shared by {p.sharedBy}</span>}
                      {p.sharedWith && <span>Shared with {p.sharedWith}</span>}
                    </div>
                  )}
                </td>
                <td className="storeSetupPriceCol" data-label="Price">
                  ${formatUsdc(p.price)}
                </td>
                <td className="storeSetupQtyCol" data-label="Qty">
                  {p.quantity ?? "—"}
                </td>
                {!isSharedIncoming && !isSharedOutgoing && (
                  <td className="storeSetupActionsCol" data-label="">
                    <div className="storeSetupProductActions">
                      <div className="storeSetupRowActions">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={p.isPinned === true}
                          aria-label={`${p.isPinned === true ? "Unpin" : "Pin"} ${p.title || "product"} to storefront`}
                          className={`storeSetupPinToggle${p.isPinned === true ? " isPinned" : ""}`}
                          disabled={pinningId === p.id}
                          onClick={() => handleTogglePin(p)}
                        >
                          <PushPinOutlinedIcon fontSize="small" />
                          <span>
                            {pinningId === p.id
                              ? "Saving..."
                              : p.isPinned === true
                                ? "Pinned"
                                : "Pin to storefront"}
                          </span>
                        </button>
                        <Link to={`/account/store/products/${p.id}/edit`}>
                          Edit
                        </Link>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingDelete({ id: p.id, title: p.title })
                          }
                          disabled={isDeleting && pendingDelete?.id === p.id}
                        >
                          {isDeleting && pendingDelete?.id === p.id
                            ? "Deleting…"
                            : "Delete"}
                        </button>
                      </div>
                      <div className="storeSetupProductShare">
                        <Select
                          size="small"
                          value={shareTarget[p.id] || ""}
                          onChange={(event) =>
                            setShareTarget((prev) => ({
                              ...prev,
                              [p.id]: event.target.value,
                            }))
                          }
                          displayEmpty
                          className="storeSetupProductSelect"
                          MenuProps={{
                            PaperProps: { className: "storeSetupProductMenu" },
                          }}
                        >
                          <MenuItem value="">
                            <em>Share with…</em>
                          </MenuItem>
                          {teamMembers.map((member) => (
                            <MenuItem
                              key={member.userId || member.id}
                              value={member.userId || member.id}
                            >
                              {member.username}
                            </MenuItem>
                          ))}
                        </Select>
                        <button
                          type="button"
                          className={`storeSetupProductShareBtn ${
                            sharingId === p.id ? "isSharing" : ""
                          }`}
                          disabled={!shareTarget[p.id] || sharingId === p.id}
                          onClick={() => handleShare(p.id)}
                        >
                          {sharingId === p.id ? "Sharing…" : "Share"}
                        </button>
                      </div>
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  const renderSharedByMe = (items) => {
    if (items.length === 0) {
      return renderTable(items, "sharedByMe");
    }

    return (
      <div className="storeSetupSharedProducts" key={`${tab}-${search}`}>
        <div className="storeSetupSharedProductsIntro">
          <span
            className="storeSetupSharedProductsIntroGraphic"
            aria-hidden="true"
          >
            <svg width="34" height="34" viewBox="0 0 34 34" fill="none">
              <rect
                x="3"
                y="9"
                width="15"
                height="18"
                rx="3"
                stroke="currentColor"
                strokeWidth="1.8"
              />
              <path
                d="M7 14h7M7 18h7M7 22h4"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
              <circle
                cx="24.5"
                cy="10"
                r="4.5"
                fill="var(--color-paper)"
                stroke="currentColor"
                strokeWidth="1.8"
              />
              <circle
                cx="27"
                cy="24"
                r="4.5"
                fill="var(--color-paper)"
                stroke="currentColor"
                strokeWidth="1.8"
              />
              <path
                d="m18 13 3-1.5M18 23l4.5.5"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </span>
          <div>
            <strong>Shared access</strong>
            <span>
              Each product is shown once with everyone who can scan it.
            </span>
          </div>
        </div>
        <div className="storeSetupSharedProductGrid">
          {items.map((product) => {
            const recipients = Array.isArray(product.sharedWith)
              ? product.sharedWith
              : product.sharedWith
                ? [{ username: product.sharedWith }]
                : [];
            return (
              <article className="storeSetupSharedProductCard" key={product.id}>
                <div className="storeSetupSharedProductVisual">
                  {product.img ? (
                    <img src={product.img} alt="" loading="lazy" />
                  ) : (
                    <span className="storeSetupThumbEmpty" aria-hidden="true" />
                  )}
                  <span
                    className="storeSetupSharedProductLinkGraphic"
                    aria-hidden="true"
                  >
                    <svg width="42" height="24" viewBox="0 0 42 24" fill="none">
                      <path
                        d="M2 12h35M30 5l7 7-7 7"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                </div>
                <div className="storeSetupSharedProductDetails">
                  <div className="storeSetupSharedProductHeading">
                    <div className="storeSetupSharedProductTitleWrap">
                      <h3 title={product.title}>{product.title}</h3>
                      <p>
                        ${formatUsdc(product.price)} · {product.quantity ?? "—"}{" "}
                        available
                      </p>
                    </div>
                    <span className="storeSetupSharedProductBadge">
                      {recipients.length}
                    </span>
                  </div>
                  <div className="storeSetupSharedRecipients">
                    <span className="storeSetupSharedRecipientsLabel">
                      Shared with
                    </span>
                    <ul>
                      {recipients.map((recipient, index) => (
                        <li
                          key={recipient.id || `${recipient.username}-${index}`}
                        >
                          <span
                            className={`storeSetupSharedAvatar storeSetupSharedAvatar--${index % 4}`}
                            aria-hidden="true"
                          >
                            {getShareInitials(recipient.username)}
                          </span>
                          <span>{recipient.username}</span>
                          <button
                            type="button"
                            className="storeSetupSharedRecipientRemove"
                            aria-label={`Remove ${recipient.username} from ${product.title}`}
                            title={`Remove ${recipient.username}`}
                            disabled={
                              !recipient.id ||
                              unsharingKeys.includes(
                                `${product.id}:${recipient.id}`,
                              )
                            }
                            onClick={() => handleUnshare(product, recipient)}
                          >
                            {unsharingKeys.includes(
                              `${product.id}:${recipient.id}`,
                            ) ? (
                              <CircularProgress
                                size={11}
                                aria-label="Removing share"
                              />
                            ) : (
                              <svg
                                width="12"
                                height="12"
                                viewBox="0 0 12 12"
                                fill="none"
                                aria-hidden="true"
                              >
                                <path
                                  d="m3 3 6 6m0-6L3 9"
                                  stroke="currentColor"
                                  strokeWidth="1.5"
                                  strokeLinecap="round"
                                />
                              </svg>
                            )}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    );
  };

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
        ref={segmentedRef}
      >
        <span
          className="storeSetupSegmentedIndicator"
          aria-hidden="true"
          style={{
            transform: `translateX(${indicator.left}px)`,
            width: indicator.width,
            opacity: indicator.ready ? 1 : 0,
          }}
        />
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

      {products !== null && (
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

      {failedTab
        ? null
        : products === null
          ? !error && <CircularProgress size={28} />
          : tab === "owned"
            ? renderTable(filteredOwned, "owned")
            : tab === "shared"
              ? renderTable(filteredShared, "shared")
              : renderSharedByMe(filteredSharedByMe)}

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
        title="Delete this product?"
        message={
          pendingDelete?.title
            ? `"${pendingDelete.title}" will be removed from your store. This can't be undone.`
            : "This product will be removed from your store. This can't be undone."
        }
        confirmLabel="Delete product"
        busy={isDeleting}
        onConfirm={handleDelete}
        onClose={() => setPendingDelete(null)}
      />
    </div>
  );
};

export default ProductsList;
