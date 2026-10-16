import React from "react";
import { Link } from "react-router-dom";
import AddShoppingCartIcon from "@mui/icons-material/AddShoppingCart";
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import FlagOutlinedIcon from "@mui/icons-material/FlagOutlined";
import ConfirmationNumberOutlinedIcon from "@mui/icons-material/ConfirmationNumberOutlined";
import CinemaScreening from "../../components/CinemaScreening/CinemaScreening";
import SeatPicker from "../../components/SeatPicker/SeatPicker";
import ProductHeroImage from "../../components/ProductHeroImage/ProductHeroImage";
import ProductReviews from "../../components/ProductReviews/ProductReviews";
import ReportModal from "../../components/ReportModal/ReportModal";
import "../../components/ReportModal/ReportModal.scss";
import SharedDialog from "../../components/SharedDialog/SharedDialog";
import { formatUsdc } from "../../lib/money";
import { cloudinaryUrl } from "../../lib/cloudinaryImage";
import { EVENT_STAGE_LABELS } from "../../lib/eventStage";
import type { CinemaDetails } from "../../lib/cinema";
import type { CinemaSeating } from "../../lib/cinemaSeats";
import type { Product } from "../../api/marketplaceApi";

export type ProductViewData = Product & {
  description?: string | null;
  img?: string;
  img2?: string;
  vendor?: string;
  tenantSlug?: string;
  admissionKind?: string;
  cinemaScreening?: (CinemaDetails & { status?: string }) | null;
  eventStage?: string;
  eventDate?: string | null;
  categories?: Array<{
    title: string;
    areaId?: string | number;
    areaSlug?: string;
    area?: { slug?: string };
  }>;
};

const REPORT_REASONS = [
  "Fake or misleading listing",
  "Wrong price or details",
  "Prohibited item",
  "Inappropriate content",
];

export function ProductImageGallery({
  data,
  selectedImg,
  setSelectedImg,
}: {
  data?: ProductViewData;
  selectedImg: string;
  setSelectedImg: (image: string) => void;
}) {
  return (
    <div className="left">
      <div className="images">
        {(["img", "img2"] as const).map((image, index) => {
          const selected = selectedImg === image;
          return (
            <button
              key={image}
              type="button"
              className="thumb"
              aria-label={`Show ${index === 0 ? "first" : "second"} image`}
              aria-pressed={selected}
              onClick={() => setSelectedImg(image)}
            >
              <img
                className={selected ? "active" : ""}
                src={cloudinaryUrl(
                  image === "img2"
                    ? data?.img2 || data?.img || ""
                    : data?.img || "",
                  300,
                )}
                alt={data?.title || ""}
                loading="lazy"
                width={150}
                height={150}
              />
            </button>
          );
        })}
      </div>
      <div className="mainImg">
        <ProductHeroImage
          data={
            data
              ? { img: data.img, img2: data.img2, title: data.title }
              : undefined
          }
          selectedImg={selectedImg}
        />
      </div>
    </div>
  );
}

export function ProductPurchaseControls({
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
  areaMetadataReady,
  areaMetadataFailed,
  retryAreas,
  areasFetching,
  productUnavailable,
  cinemaCancelled,
  eventHasPassed,
  isSoldOut,
  cinemaSalesClosed,
  data,
}: {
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
  handleAddToCart: () => void;
  areaMetadataReady: boolean;
  areaMetadataFailed: boolean;
  retryAreas: () => void;
  areasFetching: boolean;
  productUnavailable: boolean;
  cinemaCancelled: boolean;
  eventHasPassed: boolean;
  isSoldOut: boolean;
  cinemaSalesClosed: boolean;
  data?: ProductViewData;
}) {
  const seatPicker =
    seating && hasActionBar ? (
      <SeatPicker
        seating={seating}
        taken={takenSeats}
        selected={seatIds}
        onChange={setSeatIds}
      />
    ) : null;

  if (!hasActionBar) {
    const started =
      Date.now() >= Date.parse(data?.cinemaScreening?.startsAt || "");
    const unavailableLabel = productUnavailable
      ? "Product unavailable"
      : cinemaCancelled
        ? "Screening cancelled"
        : eventHasPassed
          ? "Event ended"
          : isSoldOut
            ? "Sold out"
            : cinemaSalesClosed
              ? started
                ? "Ticket sales closed · screening started"
                : "Ticket sales closed"
              : "No units available";
    return <span className="out-of-stock">{unavailableLabel}</span>;
  }

  return (
    <>
      {seatPicker}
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
            !areaMetadataReady || (seating !== null && seatIds.length === 0)
          }
        >
          <AddShoppingCartIcon fontSize="small" /> Add to cart
        </button>
        {areaMetadataFailed && (
          <span className="areaLoadFailed" role="alert">
            Couldn&apos;t load this product&apos;s details.{" "}
            <button type="button" onClick={retryAreas} disabled={areasFetching}>
              {areasFetching ? "Retrying…" : "Try again"}
            </button>
          </span>
        )}
      </div>
    </>
  );
}

export function ProductDetails({
  data,
  isAuthenticated,
  isOwnProduct,
  setShowReportModal,
  resolvedStore,
  shareToken,
  purchaseControls,
}: {
  data?: ProductViewData;
  isAuthenticated: boolean;
  isOwnProduct: boolean;
  setShowReportModal: (open: boolean) => void;
  resolvedStore?: { name: string; tenantSlug: string } | null;
  shareToken: string | null;
  purchaseControls: React.ReactNode;
}) {
  const eventStage = data?.eventStage as
    keyof typeof EVENT_STAGE_LABELS | undefined;
  return (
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
      {eventStage && EVENT_STAGE_LABELS[eventStage] && (
        <span className={`stageBadge stageBadge--${eventStage}`}>
          <ConfirmationNumberOutlinedIcon fontSize="inherit" />
          {EVENT_STAGE_LABELS[eventStage]}
        </span>
      )}
      {data?.eventStage && data?.eventDate && (
        <span className="eventDate">
          Event ends {new Date(data.eventDate).toLocaleDateString()}
        </span>
      )}
      <span className="price">${formatUsdc(data?.price)} USDC</span>
      <p>{data?.description}</p>
      {purchaseControls}
      <div className="info">
        {data?.vendor && (
          <div className="infoRow">
            <span className="infoLabel">Vendor</span>
            <span>{data.vendor}</span>
          </div>
        )}
        {!!data?.categories?.length && (
          <div className="infoRow">
            <span className="infoLabel">Category</span>
            <span>
              {data.categories.map((category) => category.title).join(", ")}
            </span>
          </div>
        )}
      </div>
      {!shareToken && data?.id && <ProductReviews productId={data.id} />}
    </div>
  );
}

export function ProductOverlays({
  data,
  showReportModal,
  setShowReportModal,
  pendingCartProduct,
  setPendingCartProduct,
  handleStartNewCart,
}: {
  data?: ProductViewData;
  showReportModal: boolean;
  setShowReportModal: (open: boolean) => void;
  pendingCartProduct: unknown;
  setPendingCartProduct: (product: null) => void;
  handleStartNewCart: () => void;
}) {
  return (
    <>
      {data?.id && (
        <ReportModal
          open={showReportModal}
          onClose={() => setShowReportModal(false)}
          targetType="PRODUCT"
          targetId={data.id}
          title="Report Listing"
          reasons={REPORT_REASONS}
        />
      )}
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
}
