import React from "react";
import "./Product.scss";
import AddShoppingCartIcon from "@mui/icons-material/AddShoppingCart";
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import FlagOutlinedIcon from "@mui/icons-material/FlagOutlined";
import useFetch from "../../hooks/useFetch";
import { useParams, Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { addToCart } from "../../redux/cartReducer";
import { selectIsAuthenticated } from "../../redux/authSlice";
import ProductSkeleton from "./ProductSkeleton";
import { toast, ToastContainer } from "react-toastify";
import { fetchStore } from "../../api/marketplaceApi";
import ReportModal from "../../components/ReportModal/ReportModal";
import "react-toastify/dist/ReactToastify.css";

const PRODUCT_REPORT_REASONS = [
  "Fake or misleading listing",
  "Wrong price or details",
  "Prohibited item",
  "Inappropriate content",
];

const Product = () => {
  const id = useParams().id;
  const [selectedImg, setSelectedImg] = React.useState("img");
  const [store, setStore] = React.useState(null);
  const [qty, setQty] = React.useState(1);
  const [showReportModal, setShowReportModal] = React.useState(false);

  const dispatch = useDispatch();
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const { data, loading, error } = useFetch(`/products/${id}`);

  // Reset the picker back to 1 whenever a different product loads (also
  // covers the id param changing while this component stays mounted).
  React.useEffect(() => {
    setQty(1);
  }, [data?.id]);

  const maxQty = data?.quantity > 0 ? data.quantity : 1;
  const decrementQty = () => setQty((q) => Math.max(1, q - 1));
  const incrementQty = () => setQty((q) => Math.min(maxQty, q + 1));

  // "Sold by" link — resolved from the product's own tenantSlug once it
  // loads, not fetched eagerly, since we don't know the tenant until then.
  // Fails silently (store stays null) if this tenant hasn't set up a
  // Store profile yet — the product itself is still viewable either way.
  React.useEffect(() => {
    if (!data?.tenantSlug) return;
    fetchStore(data.tenantSlug)
      .then(setStore)
      .catch(() => setStore(null));
  }, [data?.tenantSlug]);

  const handleAddToCart = () => {
    dispatch(
      addToCart({
        id: data.id,
        title: data.title,
        desc: data.description,
        price: data.price,
        img: data.img,
        isConsignment: data.isConsignment,
        supplierWallet: data.supplierWallet,
        quantity: qty,
      }),
    );

    toast.success(
      `${qty > 1 ? `${qty} × ` : ""}${data.title} added to cart!`,
      { containerId: "product-toast" },
    );
    setQty(1);
  };

  return (
    <div className="product">
      {loading ? (
        <ProductSkeleton />
      ) : (
        <>
          <div className="left">
            <div className="images">
              <img
                className={selectedImg === "img" ? "active" : ""}
                src={data?.img || ""}
                alt=""
                onClick={() => setSelectedImg("img")}
              />
              <img
                className={selectedImg === "img2" ? "active" : ""}
                src={data?.img2 || data?.img || ""}
                alt=""
                onClick={() => setSelectedImg("img2")}
              />
            </div>

            <div className="mainImg">
              <img src={data?.[selectedImg] || data?.img || ""} alt="" />
            </div>
          </div>

          <div className="right">
            <div className="titleRow">
              <h1>{data?.title}</h1>
              {isAuthenticated && data?.id && (
                <button
                  type="button"
                  className="reportTrigger"
                  onClick={() => setShowReportModal(true)}
                >
                  <FlagOutlinedIcon fontSize="inherit" /> Report
                </button>
              )}
            </div>
            {store && (
              <Link className="soldBy" to={`/store/${store.tenantSlug}`}>
                {store.name}
              </Link>
            )}
            <span className="price">${data?.price} USDC</span>
            <p>{data?.description}</p>

            {data?.quantity > 0 ? (
              <div className="addRow">
                <div className="qtyStepper">
                  <button
                    type="button"
                    onClick={decrementQty}
                    disabled={qty <= 1}
                    aria-label="Decrease quantity"
                  >
                    <RemoveIcon fontSize="inherit" />
                  </button>
                  <span>{qty}</span>
                  <button
                    type="button"
                    onClick={incrementQty}
                    disabled={qty >= maxQty}
                    aria-label="Increase quantity"
                  >
                    <AddIcon fontSize="inherit" />
                  </button>
                </div>
                <button className="add" onClick={handleAddToCart}>
                  <AddShoppingCartIcon fontSize="small" /> Add to cart
                </button>
              </div>
            ) : (
              <span className="out-of-stock">No units available</span>
            )}

            <div className="info">
              {data?.vendor && (
                <div className="infoRow">
                  <span className="infoLabel">Vendor</span>
                  <span>{data.vendor}</span>
                </div>
              )}
              {data?.categories?.length > 0 && (
                <div className="infoRow">
                  <span className="infoLabel">Category</span>
                  <span>{data.categories.map((c) => c.title).join(", ")}</span>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      <ToastContainer
        containerId="product-toast"
        position="top-right"
        autoClose={3000}
        hideProgressBar={false}
        newestOnTop
        closeOnClick
        pauseOnHover
        draggable
        theme="light"
      />

      {data?.id && (
        <ReportModal
          open={showReportModal}
          onClose={() => setShowReportModal(false)}
          targetType="PRODUCT"
          targetId={data.id}
          title="Report Listing"
          reasons={PRODUCT_REPORT_REASONS}
        />
      )}
    </div>
  );
};

export default Product;
