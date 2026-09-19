import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Alert,
  Button,
  CircularProgress,
  MenuItem,
  Select,
} from "@mui/material";
import {
  fetchMyProducts,
  fetchSharedProducts,
  deleteProduct,
  shareProduct,
} from "../../api/storeApi";
import { fetchTeamMembers } from "../../api/accountApi";
import { formatUsdc } from "../../lib/money";
import ConfirmDialog from "../../components/ConfirmDialog/ConfirmDialog";

// Same toolbar/table language as OrdersList and TicketsList (search box,
// .storeSetupTable's responsive column rules, the fade-in on tab/search
// change) — this used to be its own one-off layout (a fixed 440px action
// column with no small-screen handling at all, plus oversized black tab
// buttons no other Store Setup page uses), which is what made it look and
// behave differently from every tab next to it.
const ProductsList = () => {
  const [tab, setTab] = useState("owned");
  const [products, setProducts] = useState(null);
  const [sharedProducts, setSharedProducts] = useState([]);
  const [teamMembers, setTeamMembers] = useState([]);
  const [error, setError] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [shareTarget, setShareTarget] = useState({});
  const [sharingId, setSharingId] = useState(null);
  const [search, setSearch] = useState("");

  const load = async () => {
    setError(null);

    const [ownedResult, sharedResult, teamResult] = await Promise.allSettled([
      fetchMyProducts(),
      fetchSharedProducts(),
      fetchTeamMembers(),
    ]);

    const owned =
      ownedResult.status === "fulfilled" ? (ownedResult.value ?? []) : [];
    const shared =
      sharedResult.status === "fulfilled" ? (sharedResult.value ?? []) : [];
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
    if (!userId) return;
    setSharingId(productId);
    try {
      await shareProduct(productId, userId);
      setShareTarget((prev) => ({ ...prev, [productId]: "" }));
      await load();
    } catch (err) {
      setError(err?.response?.data?.message || "Could not share that product.");
    } finally {
      setSharingId(null);
    }
  };

  const renderTable = (items, shared = false) => {
    if (items.length === 0) {
      return (
        <p className="storeSetupEmpty storeSetupFilteredContent">
          {search
            ? "No products match that search."
            : shared
              ? "No shared products yet. Share one from your products list."
              : "No products yet. Add your first one to start selling."}
        </p>
      );
    }

    return (
      <div key={`${tab}-${search}`} className="storeSetupFilteredContent">
        <table className="storeSetupTable storeSetupProductsTable">
          <thead>
            <tr>
              <th className="storeSetupThumbCol"></th>
              <th className="storeSetupTitleCol">Title</th>
              <th className="storeSetupPriceCol">Price (USDC)</th>
              <th className="storeSetupQtyCol">Quantity</th>
              <th className="storeSetupTypeCol">Type</th>
              {!shared && <th className="storeSetupActionsCol"></th>}
            </tr>
          </thead>
          <tbody>
            {items.map((p) => (
              <tr key={p.id}>
                <td className="storeSetupThumb" data-label="">
                  {p.img ? (
                    <img src={p.img} alt="" />
                  ) : (
                    <span className="storeSetupThumbEmpty" />
                  )}
                </td>
                <td className="storeSetupTitleCol" data-label="">
                  {p.title}
                  {p.sharedBy && (
                    <div className="storeSetupOrderMeta">
                      Shared by {p.sharedBy}
                    </div>
                  )}
                </td>
                <td className="storeSetupPriceCol" data-label="Price">
                  ${formatUsdc(p.price)}
                </td>
                <td className="storeSetupQtyCol" data-label="Qty">
                  {p.quantity ?? "—"}
                </td>
                <td className="storeSetupTypeCol" data-label="">
                  <span className="storeSetupTypeBadge">
                    {p.type || "normal"}
                  </span>
                </td>
                {!shared && (
                  <td className="storeSetupActionsCol" data-label="">
                    <div className="storeSetupRowActions storeSetupProductShareRow">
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
                        sx={{
                          minWidth: 150,
                          width: 150,
                          "& .MuiOutlinedInput-notchedOutline": {
                            borderColor: "#d7d7d7",
                          },
                          "& .MuiOutlinedInput-root": {
                            borderRadius: "10px",
                            background: "#f3f3f3",
                            fontSize: "13px",
                            minHeight: "38px",
                            color: "#1c1c1c",
                          },
                          "& .MuiSelect-select": {
                            paddingTop: "8px",
                            paddingBottom: "8px",
                          },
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
                      <Button
                        size="small"
                        variant="outlined"
                        className="storeSetupProductShareBtn"
                        disabled={!shareTarget[p.id] || sharingId === p.id}
                        onClick={() => handleShare(p.id)}
                      >
                        {sharingId === p.id ? "Sharing…" : "Share"}
                      </Button>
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

  return (
    <div className="storeSetupPanel">
      <div className="storeSetupPanelHeader">
        <h2>Products</h2>
        <Link
          to="/account/store/products/new"
          className="storeSetupAddProductLink"
        >
          <Button variant="contained" className="storeSetupAddProductBtn">
            Add product
          </Button>
        </Link>
      </div>

      <div className="ticketFilters" aria-label="Product view">
        <button
          type="button"
          className={tab === "owned" ? "isActive" : ""}
          onClick={() => setTab("owned")}
        >
          Products
        </button>
        <button
          type="button"
          className={tab === "shared" ? "isActive" : ""}
          onClick={() => setTab("shared")}
        >
          Shared products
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
            className="storeSetupSearch"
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
          ? renderTable(filteredOwned)
          : renderTable(filteredShared, true)}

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
