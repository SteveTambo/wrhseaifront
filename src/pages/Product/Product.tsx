import { useState } from "react";
import "./Product.scss";
import { useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useSelector } from "react-redux";
import useHydratedAuth from "../../hooks/useHydratedAuth";
import { useAccountQueryKey } from "../../lib/accountQueryScope";
import { fetchMyStoreProfile } from "../../api/storeProfileApi";
import ProductPageView from "./ProductPageView";
import { fetchStore } from "../../api/marketplaceApi";
import { useProductListingQueries } from "./useProductListingQueries";
import { useProductCartActions } from "./useProductCartActions";
import { useProductPresentation } from "./useProductPresentation";
import type { AddToCartPayload } from "../../redux/cartReducer";
import type { RootState } from "../../redux/store";

const Product = () => {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const shareToken = searchParams.get("store");
  const [selectedImg, setSelectedImg] = useState("img");
  const [qty, setQty] = useState(1);
  const [seatIds, setSeatIds] = useState<string[]>([]);
  const [showReportModal, setShowReportModal] = useState(false);
  const [pendingCartProduct, setPendingCartProduct] =
    useState<AddToCartPayload | null>(null);
  const { isAuthenticated } = useHydratedAuth();
  const cartProducts = useSelector((state: RootState) => state.cart.products);
  const {
    store,
    data,
    loading,
    productUnavailable,
    areasQuery,
    foodAreaId,
    productAreaSlugs,
    areaMetadataReady,
    areaMetadataFailed,
  } = useProductListingQueries(id, shareToken);

  const {
    seating,
    cinemaCancelled,
    cinemaSalesClosed,
    isSoldOut,
    takenSeats,
    maxQty,
    eventHasPassed,
    hasActionBar,
    actionBarRef,
    decrementQty,
    incrementQty,
  } = useProductPresentation({
    id,
    data,
    storeName: store?.name,
    setQty,
    setSeatIds,
  });
  // "Sold by" is resolved from the product's tenant after the product loads
  // for public links. Private links already resolved their store above.
  const publicStoreQuery = useQuery({
    queryKey: ["store", { tenantSlug: data?.tenantSlug }],
    queryFn: () => fetchStore(data!.tenantSlug!),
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
    ownStoreQuery.data?.tenantSlug === data?.tenantSlug;

  const { handleAddToCart, handleStartNewCart } = useProductCartActions({
    data,
    productAreaSlugs,
    foodAreaId,
    seatIds,
    setSeatIds,
    qty,
    setQty,
    maxQty,
    areaMetadataReady,
    cartProducts,
    setPendingCartProduct,
    pendingCartProduct,
    hasSeating: Boolean(seating),
  });
  return (
    <ProductPageView
      loading={loading}
      data={data}
      selectedImg={selectedImg}
      setSelectedImg={setSelectedImg}
      isAuthenticated={isAuthenticated}
      isOwnProduct={isOwnProduct}
      setShowReportModal={setShowReportModal}
      resolvedStore={resolvedStore}
      shareToken={shareToken}
      seating={seating}
      hasActionBar={hasActionBar}
      takenSeats={takenSeats}
      seatIds={seatIds}
      setSeatIds={setSeatIds}
      actionBarRef={actionBarRef}
      decrementQty={decrementQty}
      qty={qty}
      incrementQty={incrementQty}
      maxQty={maxQty}
      handleAddToCart={handleAddToCart}
      isSneakerProduct={productAreaSlugs.includes("sneakers")}
      isFashionProduct={productAreaSlugs.includes("fashion")}
      areaMetadataReady={areaMetadataReady}
      areaMetadataFailed={areaMetadataFailed}
      retryAreas={() => areasQuery.refetch()}
      areasFetching={areasQuery.isFetching}
      productUnavailable={productUnavailable}
      cinemaCancelled={cinemaCancelled}
      eventHasPassed={eventHasPassed}
      isSoldOut={isSoldOut}
      cinemaSalesClosed={cinemaSalesClosed}
      showReportModal={showReportModal}
      pendingCartProduct={pendingCartProduct}
      setPendingCartProduct={setPendingCartProduct}
      handleStartNewCart={handleStartNewCart}
    />
  );
};

export default Product;
