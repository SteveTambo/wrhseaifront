import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Alert, Button, CircularProgress } from "@mui/material";
import { fetchMyProducts, deleteProduct } from "../../api/storeApi";
import { useStoreSession } from "./StoreSessionContext";

const ProductsList = () => {
  const { tenantApiKey, tenantSlug } = useStoreSession();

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
      await deleteProduct(tenantApiKey, id);
      setProducts((prev) => prev.filter((p) => p.id !== id));
    } catch (err) {
      const raw = err?.response?.data?.error ?? err?.message ?? null;
      setError(typeof raw === "string" ? raw : raw?.message || "Could not delete that product.");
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
              <th></th>
              <th>Title</th>
              <th>Price (USDC)</th>
              <th>Quantity</th>
              <th>Type</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id}>
                <td className="storeSetupThumb">
                  {p.img ? <img src={p.img} alt="" /> : <span className="storeSetupThumbEmpty" />}
                </td>
                <td>{p.title}</td>
                <td>${p.price}</td>
                <td>{p.quantity ?? "—"}</td>
                <td>{p.type || "normal"}</td>
                <td className="storeSetupRowActions">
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
