import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Alert, Button, CircularProgress } from "@mui/material";
import { fetchMyProducts, deleteProduct } from "../../api/storeApi";
import { formatUsdc } from "../../lib/money";
import ConfirmDialog from "../../components/ConfirmDialog/ConfirmDialog";

const ProductsList = () => {
  const [products, setProducts] = useState(null); // null = still loading
  const [error, setError] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  // The row awaiting confirmation. Held separately from `deletingId` so the
  // dialog stays open, with its button spinning, while the request runs.
  const [pendingDelete, setPendingDelete] = useState(null);

  const load = () => {
    setError(null);
    fetchMyProducts()
      .then(setProducts)
      .catch((err) => setError(err.message || "Could not load your products."));
  };

  useEffect(load, []);

  const handleDelete = async () => {
    if (!pendingDelete) return;
    const { id } = pendingDelete;
    setDeletingId(id);
    try {
      await deleteProduct(id);
      setProducts((prev) => prev.filter((p) => p.id !== id));
      setPendingDelete(null);
    } catch (err) {
      setError(err?.response?.data?.message || "Could not delete that product.");
      // Close on failure too: the error lands in the page-level Alert
      // above, which the open dialog would otherwise cover.
      setPendingDelete(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="storeSetupPanel">
      <div className="storeSetupPanelHeader">
        <h2>Products</h2>
        <Link to="/account/store/products/new">
          <Button variant="contained">Add product</Button>
        </Link>
      </div>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {products === null ? (
        // Guarded against a failed initial load spinning forever — same
        // fix as CategoriesManager's EntitySection, matching the pattern
        // OrdersList/TicketsList already use for their own equivalent
        // spinners.
        !error && <CircularProgress size={28} />
      ) : products.length === 0 ? (
        <p className="storeSetupEmpty">
          No products yet. Add your first one to start selling.
        </p>
      ) : (
        <table className="storeSetupTable">
          <thead>
            <tr>
              <th className="storeSetupThumbCol"></th>
              <th className="storeSetupTitleCol">Title</th>
              <th className="storeSetupPriceCol">Price (USDC)</th>
              <th className="storeSetupQtyCol">Quantity</th>
              <th className="storeSetupTypeCol">Type</th>
              <th className="storeSetupActionsCol"></th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id}>
                <td className="storeSetupThumb" data-label="">
                  {p.img ? <img src={p.img} alt="" /> : <span className="storeSetupThumbEmpty" />}
                </td>
                <td className="storeSetupTitleCol" data-label="">
                  {p.title}
                </td>
                <td className="storeSetupPriceCol" data-label="Price">
                  ${formatUsdc(p.price)}
                </td>
                <td className="storeSetupQtyCol" data-label="Qty">
                  {p.quantity ?? "—"}
                </td>
                <td className="storeSetupTypeCol" data-label="">
                  <span className="storeSetupTypeBadge">{p.type || "normal"}</span>
                </td>
                <td className="storeSetupRowActions" data-label="">
                  <Link to={`/account/store/products/${p.id}/edit`}>Edit</Link>
                  <button
                    type="button"
                    onClick={() => setPendingDelete({ id: p.id, title: p.title })}
                    disabled={deletingId === p.id}
                  >
                    {deletingId === p.id ? "Deleting…" : "Delete"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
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
        busy={deletingId !== null}
        onConfirm={handleDelete}
        onClose={() => setPendingDelete(null)}
      />
    </div>
  );
};

export default ProductsList;
