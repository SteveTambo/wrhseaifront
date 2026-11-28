import React, { useState } from "react";
import { formatEventDate } from "../../lib/formatEventDate";
import ProductSizeSelect, { APPAREL_SIZE_OPTIONS } from "./ProductSizeSelect";
import AddShoppingCartIcon from "@mui/icons-material/AddShoppingCart";
import { Link } from "react-router-dom";
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import FlagOutlinedIcon from "@mui/icons-material/FlagOutlined";
import ConfirmationNumberOutlinedIcon from "@mui/icons-material/ConfirmationNumberOutlined";
import CinemaScreening from "../../components/CinemaScreening/CinemaScreening";
import SeatPicker from "../../components/SeatPicker/SeatPicker";
import ProductHeroImage from "../../components/ProductHeroImage/ProductHeroImage";
import ProductReviews from "../../components/ProductReviews/ProductReviews";
import { cloudinaryUrl } from "../../lib/cloudinaryImage";
import { EVENT_STAGE_LABELS } from "../../lib/eventStage";
import { canonicalShoeSize } from "../../lib/shoeSizes";
import type { CinemaDetails } from "../../lib/cinema";
import type { CinemaSeating } from "../../lib/cinemaSeats";
import type { Product } from "../../api/marketplaceApi";
import { useTranslation } from "../../i18n";
import { soldOutSizes } from "../../lib/sizeAvailability";
import ProductPrice from "../../components/ProductPrice/ProductPrice";

export type ProductViewData = Product & {
  description?: string | null;
  img?: string;
  img2?: string;
  vendor?: string;
  tenantSlug?: string;
  areaId?: string | number | null;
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

export function ProductImageGallery({
  data,
  selectedImg,
  setSelectedImg,
}: {
  data?: ProductViewData;
  selectedImg: string;
  setSelectedImg: (image: string) => void;
}) {
  const { t } = useTranslation();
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
              aria-label={t(
                index === 0
                  ? "product.showFirstImage"
                  : "product.showSecondImage",
              )}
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
                loading={index === 0 ? "eager" : "lazy"}
                fetchPriority={index === 0 ? "high" : "low"}
                decoding="async"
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
  data?: ProductViewData;
}) {
  const { t } = useTranslation();
  const listedSizes = data?.sizes ?? [];
  const sizes: readonly string[] =
    listedSizes.length > 0
      ? listedSizes
      : isFashionProduct && !isSneakerProduct
        ? APPAREL_SIZE_OPTIONS
        : listedSizes;
  // Fashion and Sneakers keep per-size stock. A sold-out size stays listed,
  // greyed out, rather than vanishing (sneakers) or staying choosable
  // (fashion, which ignored the stock and failed at checkout).
  const soldOut = soldOutSizes(
    listedSizes,
    isFashionProduct || isSneakerProduct ? data?.sizeInventory : null,
  );
  const availableSizes = sizes.filter((size) => !soldOut.has(size));
  // Sizes are listed but none has stock left: nothing can be chosen.
  const allSizesSoldOut = sizes.length > 0 && availableSizes.length === 0;
  const [selectedSize, setSelectedSize] = useState("");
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
      ? t("product.unavailable")
      : cinemaCancelled
        ? t("product.screeningCancelled")
        : eventHasPassed
          ? t("product.eventEnded")
          : isSoldOut
            ? t("product.soldOut")
            : cinemaSalesClosed
              ? started
                ? t("product.salesClosedAfterStart")
                : t("product.salesClosed")
              : t("product.noUnits");
    return <span className="out-of-stock">{unavailableLabel}</span>;
  }

  return (
    <>
      {seatPicker}
      <ProductSizeSelect
        sizes={sizes}
        soldOut={soldOut}
        value={selectedSize}
        onChange={setSelectedSize}
        isSneaker={isSneakerProduct}
        isFashion={isFashionProduct}
      />
      <div className="addRow productActionBar" ref={actionBarRef}>
        <div className="qtyStepper" hidden={Boolean(seating)}>
          <button
            type="button"
            onClick={decrementQty}
            disabled={qty <= 1}
            aria-label={t("product.decreaseQuantity")}
          >
            <RemoveIcon fontSize="inherit" />
          </button>
          <span>{qty}</span>
          <button
            type="button"
            onClick={incrementQty}
            disabled={qty >= maxQty}
            aria-label={t("product.increaseQuantity")}
          >
            <AddIcon fontSize="inherit" />
          </button>
        </div>
        <button
          className="add"
          onClick={() =>
            handleAddToCart(
              availableSizes.length ? selectedSize : undefined,
              isSneakerProduct ? canonicalShoeSize(selectedSize) : selectedSize,
            )
          }
          disabled={!areaMetadataReady || allSizesSoldOut}
        >
          <AddShoppingCartIcon fontSize="small" /> {t("product.addToCart")}
        </button>
        {areaMetadataFailed && (
          <span className="areaLoadFailed" role="alert">
            {t("product.areasLoadFailed")}{" "}
            <button type="button" onClick={retryAreas} disabled={areasFetching}>
              {areasFetching ? t("product.retrying") : t("product.tryAgain")}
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
  const { t } = useTranslation();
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
            <FlagOutlinedIcon fontSize="inherit" /> {t("product.report")}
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
          {t("product.eventEnds", {
            date: formatEventDate(data.eventDate),
          })}
        </span>
      )}
      <span className="price">
        <ProductPrice
          price={data?.price}
          discountPercent={data?.discountPercent}
          prefix="$"
          suffix=" USDC"
          discountLabel={t("product.percentOff", {
            percent: data?.discountPercent,
          })}
        />
      </span>
      <p>{data?.description}</p>
      {purchaseControls}
      <div className="info">
        {data?.vendor && (
          <div className="infoRow">
            <span className="infoLabel">{t("product.vendor")}</span>
            <span>{data.vendor}</span>
          </div>
        )}
        {!!data?.categories?.length && (
          <div className="infoRow">
            <span className="infoLabel">{t("product.category")}</span>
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
