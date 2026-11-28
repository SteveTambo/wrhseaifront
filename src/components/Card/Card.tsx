import { memo, useState } from "react";
import type { Product } from "../../api/marketplaceApi";
import { useTranslation } from "../../i18n";
import { cloudinarySrcSet, cloudinaryUrl } from "../../lib/cloudinaryImage";
import { prefetchRouteOnIntent } from "../../lib/routePrefetch";
import "../../i18n/lazy";
import { EVENT_STAGE_LABELS } from "../../lib/eventStage";
import type { CinemaDetails } from "../../lib/cinema";
import { discountedProductPrice } from "../../lib/productPricing";
import { apparelSizeLabel, soldOutSizes } from "../../lib/sizeAvailability";
import { Link } from "react-router-dom";
import PushPinOutlinedIcon from "@mui/icons-material/PushPinOutlined";
import AddShoppingCartIcon from "@mui/icons-material/AddShoppingCart";
import NewCartDialog from "../NewCartDialog/NewCartDialog";
import CinemaScreening from "../CinemaScreening/CinemaScreening";
import { canQuickAdd, useCardAddToCart } from "./useCardAddToCart";
import WishlistFavoriteButton from "../WishlistFavoriteButton/WishlistFavoriteButton";
import "./Card.scss";
import { fashionSizeSystem, LETTER_SIZES } from "../../lib/fashionSizes";
import ProductPrice from "../ProductPrice/ProductPrice";

type CardProduct = Product & {
  img?: string | null;
  img2?: string | null;
  eventStage?: keyof typeof EVENT_STAGE_LABELS | null;
  admissionKind?: string | null;
  isPinned?: boolean;
  isNew?: boolean;
  cinemaScreening?: CinemaDetails | null;
};

interface CardProps {
  item: CardProduct;
  storeName?: string;
  shareToken?: string;
  priority?: boolean;
  /** Storefront and area grids only; the home page keeps plain cards. */
  quickAdd?: boolean;
  showApparelSizePicker?: boolean;
}

// At least 2x the 195px display width for high-DPI screens.
const CARD_IMAGE_WIDTH = 400;
const CARD_IMAGE_SRCSET = [240, CARD_IMAGE_WIDTH];
const APPAREL_SIZE_OPTIONS = LETTER_SIZES;

const CardComponent = ({
  item,
  storeName,
  shareToken,
  priority = false,
  quickAdd = false,
  showApparelSizePicker = false,
}: CardProps) => {
  const { t } = useTranslation();
  const mainImage = item?.img || "";
  // Only a distinct second photo is worth a hover swap.
  const secondaryImage =
    item?.img2 && item.img2 !== mainImage ? item.img2 : null;
  const stageLabel =
    item.eventStage && EVENT_STAGE_LABELS[item.eventStage]
      ? t(`cart.eventStages.${item.eventStage}`)
      : undefined;
  const productPath = `/product/${item.id}${
    shareToken ? `?store=${shareToken}` : ""
  }`;
  const listedSizes = item.sizes?.length ? item.sizes : APPAREL_SIZE_OPTIONS;
  // Every listed size is offered; one with no stock left is greyed out and
  // can't be chosen, so shoppers see it is sold out rather than missing.
  const sizeOptions = showApparelSizePicker ? listedSizes : undefined;
  const soldOut = soldOutSizes(item.sizes ?? [], item.sizeInventory);

  return (
    <div className={`card${sizeOptions ? " card--sized" : ""}`}>
      <Link
        className="cardLink"
        to={productPath}
        {...prefetchRouteOnIntent(productPath)}
      >
        {/* Event posters are letterboxed, not cropped, to keep their text. */}
        <div className={`image${stageLabel ? " image--poster" : ""}`}>
          {/* The stage wins over "New Season" when both apply: for a
              ticket, where the sale has got to is the more useful of the
              two, and stacking two badges in one corner reads as clutter. */}
          {stageLabel ? (
            <span className={`stageBadge stageBadge--${item.eventStage}`}>
              {stageLabel}
            </span>
          ) : item.admissionKind === "CINEMA" ? (
            <span className="stageBadge stageBadge--cinema">
              {t("card.screening")}
            </span>
          ) : (
            item.isNew && <span>{t("card.newSeason")}</span>
          )}
          {item.isPinned === true && (
            <span
              className="pinBadge"
              title={t("card.pinned")}
              aria-label={t("card.pinned")}
            >
              <PushPinOutlinedIcon fontSize="inherit" />
            </span>
          )}
          <img
            src={cloudinaryUrl(mainImage, CARD_IMAGE_WIDTH)}
            srcSet={cloudinarySrcSet(mainImage, CARD_IMAGE_SRCSET)}
            sizes="195px"
            alt=""
            className="mainImg"
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : "auto"}
            decoding="async"
            width={195}
            height={395}
          />
          {secondaryImage && (
            <img
              src={cloudinaryUrl(secondaryImage, CARD_IMAGE_WIDTH)}
              srcSet={cloudinarySrcSet(secondaryImage, CARD_IMAGE_SRCSET)}
              sizes="195px"
              alt=""
              className="secondImg"
              loading="lazy"
              width={195}
              height={395}
            />
          )}
        </div>
        {storeName && <span className="storeLabel">{storeName}</span>}
        <h2>{item.title}</h2>
        <CinemaScreening cinema={item.cinemaScreening} compact />
        <div className="prices">
          <h3>
            <ProductPrice
              price={item.price}
              discountPercent={item.discountPercent}
              prefix="$USDC"
              discountLabel={t("card.percentOff", {
                percent: item.discountPercent,
              })}
            />
          </h3>
        </div>
      </Link>
      <WishlistFavoriteButton
        className="wishlistFavoriteToggle--card"
        item={{
          type: "product",
          id: String(item.id),
          title: item.title,
          storeName:
            storeName || item.vendor || t("pagesText.wishlist.marketplace"),
          category: t("pagesText.wishlist.productCategory"),
          price:
            discountedProductPrice(item.price, item.discountPercent) ??
            item.price,
          oldPrice:
            item.discountPercent && item.discountPercent > 0
              ? item.price
              : null,
          image: mainImage ? cloudinaryUrl(mainImage, CARD_IMAGE_WIDTH) : "",
          imageAlt: item.title,
          location: t("pagesText.wishlist.marketplace"),
        }}
      />
      {quickAdd && canQuickAdd(item) && (
        <QuickAddButton
          item={item}
          shareToken={shareToken}
          sizeOptions={sizeOptions}
          soldOut={soldOut}
        />
      )}
    </div>
  );
};

const Card = memo(CardComponent);
Card.displayName = "Card";

const QuickAddButton = ({
  item,
  shareToken,
  sizeOptions,
  soldOut,
}: {
  item: CardProduct;
  shareToken?: string;
  sizeOptions?: readonly string[];
  soldOut: ReadonlySet<string>;
}) => {
  const { t } = useTranslation();
  const [selectedSize, setSelectedSize] = useState("");
  const sizeSystem = fashionSizeSystem(sizeOptions ?? []);
  const sizeLabel =
    sizeSystem === "waist"
      ? t("product.waistSize")
      : sizeSystem === "shirtCollar"
        ? t("product.shirtCollarSize")
        : sizeSystem === "ukDress"
          ? t("product.ukDressSize")
          : sizeSystem === "menSuit"
            ? t("product.menSuitSize")
            : t("product.size");
  // Every size sold out: nothing can be added from the card.
  const allSoldOut = Boolean(sizeOptions?.every((size) => soldOut.has(size)));
  const {
    addFromCard,
    busy,
    needsChoice,
    hasPendingProduct,
    startNewCart,
    dismissNewCart,
  } = useCardAddToCart(item, shareToken, {
    selectedSize,
    sizePickerEnabled: Boolean(sizeOptions),
  });
  return (
    <>
      <div className={`cardActions${sizeOptions ? " cardActions--sizes" : ""}`}>
        {sizeOptions && (
          <label className="cardSizeSelector">
            <span>{sizeLabel}</span>
            <select
              aria-label={sizeLabel}
              value={selectedSize}
              onChange={(event) => setSelectedSize(event.target.value)}
              onClick={(event) => event.stopPropagation()}
            >
              <option value="">{sizeLabel}</option>
              {sizeOptions.map((size) => (
                <option key={size} value={size} disabled={soldOut.has(size)}>
                  {soldOut.has(size)
                    ? `${apparelSizeLabel(size)} · ${t("product.sizeSoldOut")}`
                    : apparelSizeLabel(size)}
                </option>
              ))}
            </select>
          </label>
        )}
        <button
          type="button"
          className={`cardAdd${sizeOptions ? " cardAdd--inline" : ""}`}
          disabled={busy || allSoldOut}
          aria-label={`${needsChoice ? t("card.chooseOptions") : t("card.addToCart")}: ${item.title}`}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            void addFromCard();
          }}
        >
          {needsChoice ? (
            t("card.chooseOptions")
          ) : (
            <>
              <AddShoppingCartIcon fontSize="inherit" /> {t("card.addToCart")}
            </>
          )}
        </button>
      </div>
      {hasPendingProduct && (
        <NewCartDialog onClose={dismissNewCart} onConfirm={startNewCart} />
      )}
    </>
  );
};

export default Card;
