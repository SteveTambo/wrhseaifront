import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Alert, Button, CircularProgress } from "@mui/material";
import { fetchMyProducts, deleteProduct } from "../../api/storeApi";
import { useStoreSession } from "./StoreSessionContext";
import { formatUsdc } from "../../lib/money";

const ProductsList = () => {
  const { tenantSlug } = useStoreSession();

  const [products, setProducts] = useState(null); // null = still loading
  const [error, setError] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const load = () => {
    setError(null);
    fetchMyProducts(tenantSlug)
      .then(setProducts)
      .catch((err) => setError(err.message || "Could not load your products."));
  };

  useEffect(load, [tenantSlug]);

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this product? This can't be undone.")) return;
    setDeletingId(id);
    try {
      await deleteProduct(id);
      setProducts((prev) => prev.filter((p) => p.id !== id));
    } catch (err) {
      setError(err?.response?.data?.message || "Could not delete that product.");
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
        <CircularProgress size={28} />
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
                    onClick={() => handleDelete(p.id)}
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
    </div>
  );
};

export default ProductsList;
