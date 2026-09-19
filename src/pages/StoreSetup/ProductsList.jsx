import React, { useEffect, useState } from "react";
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

  const load = async () => {
    setError(null);

    const [ownedResult, sharedResult, teamResult] = await Promise.allSettled([
      fetchMyProducts(),
      fetchSharedProducts(),
      fetchTeamMembers(),
    ]);

    const owned = ownedResult.status === "fulfilled" ? ownedResult.value ?? [] : [];
    const shared = sharedResult.status === "fulfilled" ? sharedResult.value ?? [] : [];
    const members = (teamResult.status === "fulfilled" ? teamResult.value ?? [] : [])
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
    if (items === null || items.length === 0) {
      return (
        <p className="storeSetupEmpty">
          {shared
            ? "No shared products yet. Share one from your products list."
            : "No products yet. Add your first one to start selling."}
        </p>
      );
    }

    return (
      <table className="storeSetupTable">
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
                  <div style={{ fontSize: 12, color: "#666" }}>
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
                <td className="storeSetupRowActions" data-label="">
                  <Link to={`/account/store/products/${p.id}/edit`}>Edit</Link>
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
                    sx={{ minWidth: 140, ml: 1 }}
                  >
                    <MenuItem value="">
                      <em>Share with…</em>
                    </MenuItem>
                    {teamMembers.map((member) => (
                      <MenuItem key={member.userId || member.id} value={member.userId || member.id}>
                        {member.username}
                      </MenuItem>
                    ))}
                  </Select>
                  <Button
                    size="small"
                    variant="outlined"
                    sx={{ ml: 1 }}
                    disabled={!shareTarget[p.id] || sharingId === p.id}
                    onClick={() => handleShare(p.id)}
                  >
                    {sharingId === p.id ? "Sharing…" : "Share"}
                  </Button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    );
  };

  return (
    <div className="storeSetupPanel">
      <div className="storeSetupPanelHeader">
        <h2>Products</h2>
        <Link to="/account/store/products/new">
          <Button variant="contained">Add product</Button>
        </Link>
      </div>

      <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        <Button
          variant={tab === "owned" ? "contained" : "outlined"}
          onClick={() => setTab("owned")}
        >
          Products
        </Button>
        <Button
          variant={tab === "shared" ? "contained" : "outlined"}
          onClick={() => setTab("shared")}
        >
          Shared products
        </Button>
      </div>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {products === null
        ? !error && <CircularProgress size={28} />
        : tab === "owned"
          ? renderTable(products)
          : renderTable(sharedProducts, true)}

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
