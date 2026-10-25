import React from "react";
import { Link } from "react-router-dom";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { useTranslation } from "../../i18n";
import ProductSkeleton from "./ProductSkeleton";
import {
  ProductDetails,
  ProductImageGallery,
  ProductPurchaseControls,
  type ProductViewData,
} from "./ProductPageSections";
import { ProductOverlays } from "./ProductPageOverlays";
import type { CinemaSeating } from "../../lib/cinemaSeats";

export type { ProductViewData } from "./ProductPageSections";

type ProductPageViewProps = {
  loading: boolean;
  data?: ProductViewData;
  selectedImg: string;
  setSelectedImg: (image: string) => void;
  isAuthenticated: boolean;
  isOwnProduct: boolean;
  setShowReportModal: (open: boolean) => void;
  resolvedStore?: { name: string; tenantSlug: string } | null;
  shareToken: string | null;
  seating: CinemaSeating | null;
  hasActionBar: boolean;
  takenSeats?: string[];
  seatIds: string[];
  setSeatIds: (ids: string[]) => void;
  actionBarRef: React.RefObject<HTMLDivElement>;
  decrementQty: () => void;
  qty: number;
  incrementQty: () => void;
  maxQty: number;
  handleAddToCart: (size?: string, inventorySize?: string) => void;
  isSneakerProduct?: boolean;
  isFashionProduct?: boolean;
  areaMetadataReady: boolean;
  areaMetadataFailed: boolean;
  retryAreas: () => void;
  areasFetching: boolean;
  productUnavailable: boolean;
  cinemaCancelled: boolean;
  eventHasPassed: boolean;
  isSoldOut: boolean;
  cinemaSalesClosed: boolean;
  showReportModal: boolean;
  pendingCartProduct: unknown;
  setPendingCartProduct: (product: null) => void;
  handleStartNewCart: () => void;
};

export default function ProductPageView(props: ProductPageViewProps) {
  const {
    loading,
    data,
    selectedImg,
    setSelectedImg,
    isAuthenticated,
    isOwnProduct,
    setShowReportModal,
    resolvedStore,
    shareToken,
    seating,
    hasActionBar,
    takenSeats,
    seatIds,
    setSeatIds,
    actionBarRef,
    decrementQty,
    qty,
    incrementQty,
    maxQty,
    handleAddToCart,
    isSneakerProduct = false,
    isFashionProduct = false,
    areaMetadataReady,
    areaMetadataFailed,
    retryAreas,
    areasFetching,
    productUnavailable,
    cinemaCancelled,
    eventHasPassed,
    isSoldOut,
    cinemaSalesClosed,
    showReportModal,
    pendingCartProduct,
    setPendingCartProduct,
    handleStartNewCart,
  } = props;

  const { t } = useTranslation();
  const storePath = shareToken
    ? `/store/private/${shareToken}`
    : resolvedStore
      ? `/store/${resolvedStore.tenantSlug}`
      : "";

  const purchaseControls = (
    <ProductPurchaseControls
      data={data}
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
      isSneakerProduct={isSneakerProduct}
      isFashionProduct={isFashionProduct}
      areaMetadataReady={areaMetadataReady}
      areaMetadataFailed={areaMetadataFailed}
      retryAreas={retryAreas}
      areasFetching={areasFetching}
      productUnavailable={productUnavailable}
      cinemaCancelled={cinemaCancelled}
      eventHasPassed={eventHasPassed}
      isSoldOut={isSoldOut}
      cinemaSalesClosed={cinemaSalesClosed}
    />
  );

  return (
    <>
      {storePath && resolvedStore && (
        <Link className="productBackLink" to={storePath}>
          <ArrowBackIcon fontSize="inherit" aria-hidden="true" />
          {t("product.backToStore", { store: resolvedStore.name })}
        </Link>
      )}
      <div className="product">
        {loading ? (
          <ProductSkeleton />
        ) : (
          <>
            <ProductImageGallery
              data={data}
              selectedImg={selectedImg}
              setSelectedImg={setSelectedImg}
            />
            <ProductDetails
              data={data}
              isAuthenticated={isAuthenticated}
              isOwnProduct={isOwnProduct}
              setShowReportModal={setShowReportModal}
              resolvedStore={resolvedStore}
              shareToken={shareToken}
              purchaseControls={purchaseControls}
            />
          </>
        )}
      </div>
      <ProductOverlays
        data={data}
        showReportModal={showReportModal}
        setShowReportModal={setShowReportModal}
        pendingCartProduct={pendingCartProduct}
        setPendingCartProduct={setPendingCartProduct}
        handleStartNewCart={handleStartNewCart}
      />
    </>
  );
}
