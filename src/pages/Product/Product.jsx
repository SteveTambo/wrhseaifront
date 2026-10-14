// @ts-nocheck
import SharedDialog from "../../components/SharedDialog/SharedDialog";
import React from "react";
import "./Product.scss";
import { formatUsdc } from "../../lib/money";
import AddShoppingCartIcon from "@mui/icons-material/AddShoppingCart";
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import FlagOutlinedIcon from "@mui/icons-material/FlagOutlined";
import ConfirmationNumberOutlinedIcon from "@mui/icons-material/ConfirmationNumberOutlined";
import CinemaScreening from "../../components/CinemaScreening/CinemaScreening";
import SeatPicker from "../../components/SeatPicker/SeatPicker";
import { isValidSeating } from "../../lib/cinemaSeats";
import { EVENT_STAGE_LABELS } from "../../lib/eventStage";
import { useParams, Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useDispatch, useSelector } from "react-redux";
import { addToCart, resetCart } from "../../redux/cartReducer";
import useHydratedAuth from "../../hooks/useHydratedAuth";
import { useAccountQueryKey } from "../../lib/accountQueryScope";
import { fetchMyStoreProfile } from "../../api/storeProfileApi";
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
import { productDescription } from "../../lib/seoText";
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
  const [seatIds, setSeatIds] = React.useState([]);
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
  // A private link whose store lookup failed (bad or revoked token) leaves
  // the product query disabled, and a disabled query stays pending forever.
  const privateStoreUnavailable =
    !!shareToken &&
    (storeQuery.isError || (storeQuery.isSuccess && !store?.tenantSlug));
  const loading = productQuery.isPending && !privateStoreUnavailable;
  const productUnavailable = productQuery.isError || privateStoreUnavailable;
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
  // The cart keeps Food orders apart, so it needs each category's area. A
  // failed areas request used to leave Add to cart disabled with no reason
  // given; the product's own area slugs are enough when it has them.
  const areaMetadataReady =
    (Array.isArray(areasQuery.data) || areasQuery.isError) &&
    (data?.categories ?? []).every(
      (category) =>
        !category.areaId ||
        category.areaSlug ||
        category.area?.slug ||
        areas.some((area) => String(area.id) === String(category.areaId)),
    );
  const areaMetadataFailed = areasQuery.isError && !areaMetadataReady;

  // Reset the picker back to 1 whenever a different product loads (also
  // covers the id param changing while this component stays mounted).
  React.useEffect(() => {
    setQty(1);
    setSeatIds([]);
  }, [data?.id]);

  // A reserved-seating screening sells the seats picked, not a quantity.
  const seating = isValidSeating(data?.cinemaScreening?.seating)
    ? data.cinemaScreening.seating
    : null;
  const isCinemaListing = data?.admissionKind === "CINEMA";
  const cinemaCancelled =
    isCinemaListing && data?.cinemaScreening?.status === "CANCELLED";
  const cinemaSalesClosed =
    isCinemaListing &&
    Date.now() >= Date.parse(data?.cinemaScreening?.salesCloseAt);
  const cinemaSoldOut =
    isCinemaListing && Number(data?.quantity) <= 0 && !cinemaCancelled;
  const isSoldOut = data?.eventStage === "sold_out" || cinemaSoldOut;
  const takenSeats = data?.cinemaScreening?.takenSeats;
  // Seats someone else took since this page loaded drop out of the selection.
  React.useEffect(() => {
    if (!takenSeats?.length) return;
    setSeatIds((current) =>
      current.some((id) => takenSeats.includes(id))
        ? current.filter((id) => !takenSeats.includes(id))
        : current,
    );
  }, [takenSeats]);

  const maxQty = data?.quantity > 0 ? data.quantity : 1;
  React.useEffect(() => {
    setQty((current) => Math.min(current, maxQty));
  }, [maxQty]);

  // Same text the prerendered HTML carries (scripts/prerender.mjs).
  useDocumentMeta({
    title: data?.title,
    description: productDescription({
      title: data?.title,
      price: data?.price,
      storeName: store?.name || data?.vendor,
      description: data?.description,
    }),
    path: `/product/${id}`,
  });

  // Product/Offer structured data, so search results can show price and
  // availability. Currency is "USD" because Offer needs an ISO 4217 code and
  // USDC isn't one; the price is the USD-pegged amount shown.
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
              data.quantity > 0 &&
              data.eventStage !== "sold_out" &&
              !cinemaSalesClosed &&
              !cinemaCancelled
                ? "https://schema.org/InStock"
                : "https://schema.org/OutOfStock",
          },
        }
      : null,
  );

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
  const hasActionBar =
    data?.quantity > 0 &&
    !isSoldOut &&
    !cinemaSalesClosed &&
    !cinemaCancelled &&
    !eventHasPassed;
  const actionBarRef = React.useRef(null);

  React.useEffect(() => {
    const bar = actionBarRef.current;
    const root = document.documentElement;
    if (!hasActionBar || !bar) return undefined;

    document.body.classList.add("hasBottomBar");
    const publishHeight = (height) =>
      root.style.setProperty("--bottomBarH", `${height}px`);

    // Below 768px the add-to-cart bar is pinned to the bottom, and its height
    // is published as --bottomBarH so the assistant launcher sits above it.
    // Set once now, because ResizeObserver doesn't fire in a background tab,
    // then on every change.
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

  // Shares Store.jsx's query, so moving between your store and its products
  // costs no extra request. Only hides the Report button: the API refuses a
  // report on your own product (REPORT_OWN_PRODUCT).
  const ownStoreQuery = useQuery({
    queryKey: useAccountQueryKey(["my-store-profile-for-store-owner-check"]),
    // A missing cookie here must not sign the user out of a public page.
    queryFn: () => fetchMyStoreProfile({ keepSession: true }),
    enabled: Boolean(isAuthenticated && data?.tenantSlug),
    retry: false,
  });
  const isOwnProduct =
    Boolean(data?.tenantSlug) &&
    ownStoreQuery.data?.tenantSlug === data.tenantSlug;

  const cartProductPayload = () => ({
    id: data.id,
    title: data.title,
    desc: data.description,
    price: data.price,
    img: data.img,
    admissionKind: data.admissionKind,
    cinema: data.cinemaScreening,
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
    ...(seating ? { seatIds } : {}),
    quantity: seating ? seatIds.length : Math.min(qty, maxQty),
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
    setSeatIds([]);
  };

  const handleAddToCart = () => {
    if (!areaMetadataReady) {
      showToast(
        "Product area details are still loading. Try again shortly.",
        "error",
      );
      return;
    }

    if (seating && seatIds.length === 0) {
      showToast("Pick your seats first.", "info");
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
    const screeningConflict = cartProducts.some(
      (item) =>
        (item.admissionKind === "CINEMA" ||
          product.admissionKind === "CINEMA") &&
        String(item.id) !== String(product.id) &&
        !isFoodItem(item) &&
        !isFoodItem(product),
    );
    if (screeningConflict) {
      showToast(
        "Buy one screening per ticket checkout. Complete or clear the current cart first.",
        "info",
      );
      return;
    }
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
                {/* Main image loads eagerly; thumbnails are lazy. */}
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
                {isAuthenticated && data?.id && !isOwnProduct && (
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
              <CinemaScreening cinema={data?.cinemaScreening} />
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

              {seating && hasActionBar && (
                <SeatPicker
                  seating={seating}
                  taken={takenSeats}
                  selected={seatIds}
                  onChange={setSeatIds}
                />
              )}

              {hasActionBar ? (
                <div className="addRow productActionBar" ref={actionBarRef}>
                  <div className="qtyStepper" hidden={Boolean(seating)}>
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
                    disabled={
                      !areaMetadataReady || (seating && seatIds.length === 0)
                    }
                  >
                    <AddShoppingCartIcon fontSize="small" /> Add to cart
                  </button>
                  {areaMetadataFailed && (
                    <span className="areaLoadFailed" role="alert">
                      Couldn&apos;t load this product&apos;s details.{" "}
                      <button
                        type="button"
                        onClick={() => areasQuery.refetch()}
                        disabled={areasQuery.isFetching}
                      >
                        {areasQuery.isFetching ? "Retrying…" : "Try again"}
                      </button>
                    </span>
                  )}
                </div>
              ) : (
                <span className="out-of-stock">
                  {productUnavailable
                    ? "Product unavailable"
                    : cinemaCancelled
                      ? "Screening cancelled"
                      : eventHasPassed
                        ? "Event ended"
                        : isSoldOut
                          ? "Sold out"
                          : cinemaSalesClosed
                            ? Date.now() >=
                              Date.parse(data.cinemaScreening?.startsAt)
                              ? "Ticket sales closed · screening started"
                              : "Ticket sales closed"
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
