// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import SharedDialog from "../../components/SharedDialog/SharedDialog";
import React from "react";
import "./Product.scss";
import { formatUsdc } from "../../lib/money";
import AddShoppingCartIcon from "@mui/icons-material/AddShoppingCart";
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import FlagOutlinedIcon from "@mui/icons-material/FlagOutlined";
import ConfirmationNumberOutlinedIcon from "@mui/icons-material/ConfirmationNumberOutlined";
import { EVENT_STAGE_LABELS } from "../../lib/eventStage";
import { useParams, Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useDispatch, useSelector } from "react-redux";
import { addToCart, resetCart } from "../../redux/cartReducer";
import useHydratedAuth from "../../hooks/useHydratedAuth";
import ProductSkeleton from "./ProductSkeleton";
import ProductReviews from "../../components/ProductReviews/ProductReviews";
import { showToast } from "../../lib/toastStore";
import {
  fetchAreas,
  fetchPrivateStore,
  fetchProduct,
  fetchProducts,
  fetchStore,
} from "../../api/marketplaceApi";
import ReportModal from "../../components/ReportModal/ReportModal";
import "../../components/ReportModal/ReportModal.scss";
import { cloudinaryUrl } from "../../lib/cloudinaryImage";
import useDocumentMeta from "../../hooks/useDocumentMeta";
import useJsonLd from "../../hooks/useJsonLd";

const PRODUCT_REPORT_REASONS = [
  "Fake or misleading listing",
  "Wrong price or details",
  "Prohibited item",
  "Inappropriate content",
];

const Product = () => {
  const id = useParams().id;
  const [searchParams] = useSearchParams();
  const shareToken = searchParams.get("store");
  const [selectedImg, setSelectedImg] = React.useState("img");
  const [qty, setQty] = React.useState(1);
  const [showReportModal, setShowReportModal] = React.useState(false);
  const [pendingCartProduct, setPendingCartProduct] = React.useState(null);

  const dispatch = useDispatch();
  const { isAuthenticated } = useHydratedAuth();
  const cartProducts = useSelector((state) => state.cart.products);
  const storeQuery = useQuery({
    queryKey: [
      "store",
      shareToken ? { shareToken } : { tenantSlug: undefined },
    ],
    queryFn: () =>
      shareToken ? fetchPrivateStore(shareToken) : Promise.resolve(null),
    enabled: !!shareToken,
    retry: false,
  });
  const store = storeQuery.data;
  const productParams =
    shareToken && store?.tenantSlug
      ? { tenantSlug: store.tenantSlug, shareToken }
      : {};
  const productQuery = useQuery({
    queryKey: ["product", id, productParams],
    queryFn: async () => {
      try {
        return await fetchProduct(id, productParams);
      } catch (error) {
        // The private catalog endpoint returns live quantity even when a
        // deployment rejects the equivalent single-product request with 404.
        // Without this fallback, the page presents that failed read as zero stock.
        if (!shareToken || error?.response?.status !== 404) throw error;

        const products = await fetchProducts(productParams);
        const privateProduct = products.find(
          (product) => String(product.id) === String(id),
        );
        if (!privateProduct) throw error;
        return privateProduct;
      }
    },
    enabled: !!id && (!shareToken || !!store?.tenantSlug),
    retry: false,
  });
  const data = productQuery.data;
  const loading = productQuery.isPending;
  const areasQuery = useQuery({
    queryKey: ["areas"],
    queryFn: fetchAreas,
    staleTime: 5 * 60 * 1000,
  });
  const areas = Array.isArray(areasQuery.data) ? areasQuery.data : [];
  const foodAreaId = areas.find((area) => area.slug === "food")?.id ?? null;
  const productAreaSlugs = (data?.categories ?? [])
    .map((category) => {
      if (category.areaSlug || category.area?.slug) {
        return category.areaSlug || category.area.slug;
      }
      return areas.find((area) => String(area.id) === String(category.areaId))
        ?.slug;
    })
    .filter(Boolean);
  const areaMetadataReady =
    Array.isArray(areasQuery.data) &&
    (data?.categories ?? []).every(
      (category) =>
        !category.areaId ||
        category.areaSlug ||
        category.area?.slug ||
        areas.some((area) => String(area.id) === String(category.areaId)),
    );

  // Reset the picker back to 1 whenever a different product loads (also
  // covers the id param changing while this component stays mounted).
  React.useEffect(() => {
    setQty(1);
  }, [data?.id]);

  const maxQty = data?.quantity > 0 ? data.quantity : 1;
  React.useEffect(() => {
    setQty((current) => Math.min(current, maxQty));
  }, [maxQty]);

  useDocumentMeta({
    title: data?.title,
    description: data?.description || undefined,
    path: `/product/${id}`,
  });

  // Product/Offer, not just the page-level Organization/WebSite in
  // index.html -- this is what makes a listing eligible for price and
  // availability directly in a search result. priceCurrency is "USD"
  // rather than "USDC": schema.org's Offer wants an ISO 4217 code, USDC
  // isn't one, and the price is already the USD-pegged figure shown to
  // the buyer (Product.jsx's own `$${formatUsdc(price)}` above).
  useJsonLd(
    data
      ? {
          "@context": "https://schema.org",
          "@type": "Product",
          name: data.title,
          description: data.description || undefined,
          image: data.img ? cloudinaryUrl(data.img, 1000) : undefined,
          sku: String(data.id),
          offers: {
            "@type": "Offer",
            url: `https://www.wrhse.top/product/${id}`,
            priceCurrency: "USD",
            price: data.price,
            availability:
              data.quantity > 0
                ? "https://schema.org/InStock"
                : "https://schema.org/OutOfStock",
          },
        }
      : null,
  );

  // Below 768px the add-to-cart row is pinned to the bottom of the screen
  // (see .productActionBar in Product.scss). The assistant launcher has to
  // lift above it rather than sitting on top of the primary CTA, so the
  // bar's measured height goes onto <html> as --bottomBarH and the
  // launcher offsets itself by that. Measured rather than hard-coded: the
  // bar's height moves with the safe-area inset and with the button's own
  // type size, and a constant that is a few px short puts the FAB back on
  // top of the button it was moved off.
  // A sold-out ticket can't be bought whatever its stock says — the API
  // refuses it at checkout (wrhseapi's lib/checkoutLineItems.js).
  const isSoldOut = data?.eventStage === "sold_out";
  const eventEndDate = data?.eventDate ? new Date(data.eventDate) : null;
  const today = new Date();
  const eventHasPassed =
    data?.eventStage &&
    eventEndDate &&
    !Number.isNaN(eventEndDate.getTime()) &&
    Date.UTC(
      eventEndDate.getUTCFullYear(),
      eventEndDate.getUTCMonth(),
      eventEndDate.getUTCDate(),
    ) < Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const hasActionBar = data?.quantity > 0 && !isSoldOut && !eventHasPassed;
  const actionBarRef = React.useRef(null);

  React.useEffect(() => {
    const bar = actionBarRef.current;
    const root = document.documentElement;
    if (!hasActionBar || !bar) return undefined;

    document.body.classList.add("hasBottomBar");
    const publishHeight = (height) =>
      root.style.setProperty("--bottomBarH", `${height}px`);

    // Once up front so the launcher is in the right place on the very
    // first frame, then on every subsequent change. ResizeObserver's
    // initial callback is delivered as part of the rendering lifecycle,
    // which means it does not arrive at all while the page is in a
    // background tab -- so it can't be the only source of the value.
    publishHeight(bar.offsetHeight);
    const observer = new ResizeObserver(([entry]) => {
      publishHeight(entry.target.offsetHeight);
    });
    observer.observe(bar);

    return () => {
      observer.disconnect();
      document.body.classList.remove("hasBottomBar");
      root.style.removeProperty("--bottomBarH");
    };
  }, [hasActionBar]);
  const decrementQty = () => setQty((q) => Math.max(1, q - 1));
  const incrementQty = () => setQty((q) => Math.min(maxQty, q + 1));

  // "Sold by" is resolved from the product's tenant after the product loads
  // for public links. Private links already resolved their store above.
  const publicStoreQuery = useQuery({
    queryKey: ["store", { tenantSlug: data?.tenantSlug }],
    queryFn: () => fetchStore(data.tenantSlug),
    enabled: !shareToken && !!data?.tenantSlug,
    retry: false,
  });
  const resolvedStore = shareToken ? store : publicStoreQuery.data;

  const cartProductPayload = () => ({
    id: data.id,
    title: data.title,
    desc: data.description,
    price: data.price,
    img: data.img,
    eventStage: data.eventStage,
    eventDate: data.eventDate,
    isConsignment: data.isConsignment,
    supplierWallet: data.supplierWallet,
    tenantSlug: data.tenantSlug,
    areaIds: data.categories?.length
      ? data.categories.map((category) => category.areaId).filter(Boolean)
      : ["unassigned"],
    areaSlugs: [...new Set(productAreaSlugs)],
    foodAreaId,
    quantity: Math.min(qty, maxQty),
    acceptedPaymentMethods: data.acceptedPaymentMethods,
  });

  const addProductToCart = (product, { resetForFood = false } = {}) => {
    dispatch(addToCart(product));

    showToast(
      resetForFood
        ? `Cart reset to keep Food orders separate. ${product.title} was added.`
        : `${product.quantity > 1 ? `${product.quantity} \u00d7 ` : ""}${product.title} added to cart!`,
      resetForFood ? "info" : "success",
    );
    setQty(1);
  };

  const handleAddToCart = () => {
    if (!areaMetadataReady) {
      showToast(
        "Product area details are still loading. Try again shortly.",
        "error",
      );
      return;
    }

    const product = cartProductPayload();
    const isFoodItem = (item) =>
      Boolean(
        item.areaSlugs?.some((slug) => String(slug).toLowerCase() === "food") ||
        (foodAreaId != null &&
          item.areaIds?.some(
            (areaId) => String(areaId) === String(foodAreaId),
          )),
      );
    const foodAreaConflict = cartProducts.some(
      (item) => isFoodItem(item) !== isFoodItem(product),
    );
    if (foodAreaConflict) {
      addProductToCart(product, { resetForFood: true });
      return;
    }

    const belongsToAnotherStore =
      cartProducts.length > 0 &&
      cartProducts.some((item) => item.tenantSlug !== product.tenantSlug);

    if (belongsToAnotherStore) {
      setPendingCartProduct(product);
      return;
    }
    addProductToCart(product);
  };

  const handleStartNewCart = () => {
    if (!pendingCartProduct) return;
    dispatch(resetCart());
    addProductToCart(pendingCartProduct);
    setPendingCartProduct(null);
  };

  return (
    <>
      <div className="product">
        {loading ? (
          <ProductSkeleton />
        ) : (
          <>
            <div className="left">
              <div className="images">
                <button
                  type="button"
                  className="thumb"
                  aria-label="Show first image"
                  aria-pressed={selectedImg === "img"}
                  onClick={() => setSelectedImg("img")}
                >
                  <img
                    className={selectedImg === "img" ? "active" : ""}
                    src={cloudinaryUrl(data?.img || "", 300)}
                    alt={data?.title || ""}
                    loading="lazy"
                    width={150}
                    height={150}
                  />
                </button>
                <button
                  type="button"
                  className="thumb"
                  aria-label="Show second image"
                  aria-pressed={selectedImg === "img2"}
                  onClick={() => setSelectedImg("img2")}
                >
                  <img
                    className={selectedImg === "img2" ? "active" : ""}
                    src={cloudinaryUrl(data?.img2 || data?.img || "", 300)}
                    alt={data?.title || ""}
                    loading="lazy"
                    width={150}
                    height={150}
                  />
                </button>
              </div>

              <div className="mainImg">
                {/* The primary, above-the-fold image on this page — kept
                  eager (no loading="lazy") unlike the thumbnails. */}
                <img
                  src={cloudinaryUrl(
                    data?.[selectedImg] || data?.img || "",
                    1000,
                  )}
                  alt={data?.title || ""}
                />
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
              {resolvedStore && (
                <Link
                  className="soldBy"
                  to={
                    shareToken
                      ? `/store/private/${shareToken}`
                      : `/store/${resolvedStore.tenantSlug}`
                  }
                >
                  {resolvedStore.name}
                </Link>
              )}
              {EVENT_STAGE_LABELS[data?.eventStage] && (
                <span className={`stageBadge stageBadge--${data.eventStage}`}>
                  <ConfirmationNumberOutlinedIcon fontSize="inherit" />
                  {EVENT_STAGE_LABELS[data.eventStage]}
                </span>
              )}
              {data?.eventStage && data?.eventDate && (
                <span className="eventDate">
                  Event ends {new Date(data.eventDate).toLocaleDateString()}
                </span>
              )}
              <span className="price">${formatUsdc(data?.price)} USDC</span>
              <p>{data?.description}</p>

              {hasActionBar ? (
                <div className="addRow productActionBar" ref={actionBarRef}>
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
                  <button
                    className="add"
                    onClick={handleAddToCart}
                    disabled={!areaMetadataReady}
                  >
                    <AddShoppingCartIcon fontSize="small" /> Add to cart
                  </button>
                </div>
              ) : (
                <span className="out-of-stock">
                  {productQuery.isError
                    ? "Product unavailable"
                    : eventHasPassed
                      ? "Event ended"
                      : isSoldOut
                        ? "Sold out"
                        : "No units available"}
                </span>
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
                    <span>
                      {data.categories.map((c) => c.title).join(", ")}
                    </span>
                  </div>
                )}
              </div>
              {!shareToken && data?.id && (
                <ProductReviews productId={data.id} />
              )}
            </div>
          </>
        )}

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
      {pendingCartProduct && (
        <SharedDialog
          open
          onClose={() => setPendingCartProduct(null)}
          aria-labelledby="new-store-cart-title"
          slotProps={{ paper: { className: "reportModal" } }}
        >
          <div className="reportModalHeader">
            <div className="reportModalTitle">
              <span className="reportModalIcon">
                <AddShoppingCartIcon fontSize="small" />
              </span>
              <h3 id="new-store-cart-title">Start a new cart?</h3>
            </div>
            <button
              type="button"
              onClick={() => setPendingCartProduct(null)}
              aria-label="Close"
            >
              ×
            </button>
          </div>
          <p>
            You can only check out from one store and one area at a time.
            Starting a new cart will remove the items currently in your cart.
          </p>
          <div className="reportModalButtons">
            <button
              type="button"
              className="reportCancelBtn"
              onClick={() => setPendingCartProduct(null)}
            >
              Keep current cart
            </button>
            <button
              type="button"
              className="reportSubmitBtn"
              onClick={handleStartNewCart}
            >
              Start new cart
            </button>
          </div>
        </SharedDialog>
      )}
    </>
  );
};

export default Product;
