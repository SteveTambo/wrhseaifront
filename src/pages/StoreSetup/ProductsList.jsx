import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Alert, CircularProgress, MenuItem, Select } from "@mui/material";
import {
  fetchMyProducts,
  fetchSharedProducts,
  fetchProductsSharedByMe,
  deleteProduct,
  shareProduct,
} from "../../api/storeApi";
import { fetchTeamMembers } from "../../api/accountApi";
import { formatUsdc } from "../../lib/money";
import ConfirmDialog from "../../components/ConfirmDialog/ConfirmDialog";
import { showToast } from "../../lib/toastStore";
import "./ProductsList.scss";

// Same toolbar/table language as OrdersList and TicketsList (search box,
// .storeSetupTable's responsive column rules, the fade-in on tab/search
// change), with the Products-only refinements — segmented view switch,
// quiet row actions, grouped share control — living in ProductsList.scss
// under .storeSetupProducts so the other Store Setup tabs are untouched.
const ProductsList = () => {
  const [tab, setTab] = useState("owned");
  const [products, setProducts] = useState(null);
  const [sharedProducts, setSharedProducts] = useState([]);
  const [productsSharedByMe, setProductsSharedByMe] = useState([]);
  const [teamMembers, setTeamMembers] = useState([]);
  const [error, setError] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [shareTarget, setShareTarget] = useState({});
  const [sharingId, setSharingId] = useState(null);
  const [shareSuccessId, setShareSuccessId] = useState(null);
  const [search, setSearch] = useState("");

  const load = async () => {
    setError(null);

    const [ownedResult, sharedResult, sharedByMeResult, teamResult] =
      await Promise.allSettled([
        fetchMyProducts(),
        fetchSharedProducts(),
        fetchProductsSharedByMe(),
        fetchTeamMembers(),
      ]);

    const owned =
      ownedResult.status === "fulfilled" ? (ownedResult.value ?? []) : [];
    const shared =
      sharedResult.status === "fulfilled" ? (sharedResult.value ?? []) : [];
    const sharedByMe =
      sharedByMeResult.status === "fulfilled"
        ? (sharedByMeResult.value ?? [])
        : [];
    const members = (
      teamResult.status === "fulfilled" ? (teamResult.value ?? []) : []
    )
      .filter(Boolean)
      .map((member) => ({
        ...member,
        userId: member.userId ?? member.id ?? member.memberUserId ?? "",
        username: member.username ?? member.name ?? "Unknown team member",
      }))
      .filter((member) => member.userId);

    setProducts(owned);
    setSharedProducts(shared);
    setProductsSharedByMe(sharedByMe);
    setTeamMembers(members);

    if (ownedResult.status === "rejected") {
      setError("Could not load your products.");
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleDelete = async () => {
    if (!pendingDelete) return;
    const { id } = pendingDelete;
    setDeletingId(id);
    try {
      await deleteProduct(id);
      setProducts((prev) => prev.filter((p) => p.id !== id));
      setPendingDelete(null);
    } catch (err) {
      setError(
        err?.response?.data?.message || "Could not delete that product.",
      );
      setPendingDelete(null);
    } finally {
      setDeletingId(null);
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
          sharedWith: teammate?.username || "A teammate",
          isShared: true,
        };

        setProductsSharedByMe((prev) => [
          outgoingShare,
          ...prev.filter((item) => item.id !== productId),
        ]);
      }

      setShareTarget((prev) => ({ ...prev, [productId]: "" }));
      setShareSuccessId(productId);
      showToast(
        teammate?.username
          ? `“${product?.title || "Product"}” shared with ${teammate.username}.`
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

  const renderTable = (items, mode = "owned") => {
    const isSharedIncoming = mode === "shared";
    const isSharedOutgoing = mode === "sharedByMe";

    if (items.length === 0) {
      return (
        <p className="storeSetupEmpty storeSetupFilteredContent">
          {search
            ? "No products match that search."
            : isSharedIncoming
              ? "No products shared with you yet."
              : isSharedOutgoing
                ? "You haven’t shared any products yet."
                : "No products yet. Add your first one to start selling."}
        </p>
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
              <tr key={p.id} className={shareSuccessId === p.id ? "storeSetupShareSuccess" : ""}>
                <td className="storeSetupThumb" data-label="">
                  {p.img ? (
                    <img src={p.img} alt="" loading="lazy" />
                  ) : (
                    <span className="storeSetupThumbEmpty" />
                  )}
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
                        <Link to={`/account/store/products/${p.id}/edit`}>
                          Edit
                        </Link>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingDelete({ id: p.id, title: p.title })
                          }
                          disabled={deletingId === p.id}
                        >
                          {deletingId === p.id ? "Deleting…" : "Delete"}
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

  // Client-side only: fetchMyProducts/fetchSharedProducts already return a
  // merchant's whole catalogue in one shot (no page/pageSize on the API),
  // so there's nothing to ask the server for — this just matches the
  // search box every other Store Setup list has.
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
        <button
          type="button"
          className={tab === "owned" ? "isActive" : ""}
          aria-pressed={tab === "owned"}
          onClick={() => setTab("owned")}
        >
          Products
        </button>
        <button
          type="button"
          className={tab === "shared" ? "isActive" : ""}
          aria-pressed={tab === "shared"}
          onClick={() => setTab("shared")}
        >
          Shared with me
        </button>
        <button
          type="button"
          className={tab === "sharedByMe" ? "isActive" : ""}
          aria-pressed={tab === "sharedByMe"}
          onClick={() => setTab("sharedByMe")}
        >
          Products I shared
        </button>
      </div>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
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

      {products === null
        ? !error && <CircularProgress size={28} />
        : tab === "owned"
          ? renderTable(filteredOwned, "owned")
          : tab === "shared"
            ? renderTable(filteredShared, "shared")
            : renderTable(filteredSharedByMe, "sharedByMe")}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete this product?"
        message={
          pendingDelete?.title
            ? `"${pendingDelete.title}" will be removed from your store. This can't be undone.`
            : "This product will be removed from your store. This can't be undone."
        }
        confirmLabel="Delete product"
        busy={deletingId !== null}
        onConfirm={handleDelete}
        onClose={() => setPendingDelete(null)}
      />
    </div>
  );
};

export default ProductsList;
