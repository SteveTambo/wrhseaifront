import type { Product } from "../../api/marketplaceApi";
import { useTranslation } from "../../i18n";
import { cloudinarySrcSet, cloudinaryUrl } from "../../lib/cloudinaryImage";
import { prefetchRouteOnIntent } from "../../lib/routePrefetch";
import { EVENT_STAGE_LABELS } from "../../lib/eventStage";
import type { CinemaDetails } from "../../lib/cinema";
import { formatUsdc } from "../../lib/money";
import { Link } from "react-router-dom";
import PushPinOutlinedIcon from "@mui/icons-material/PushPinOutlined";
import AddShoppingCartIcon from "@mui/icons-material/AddShoppingCart";
import NewCartDialog from "../NewCartDialog/NewCartDialog";
import CinemaScreening from "../CinemaScreening/CinemaScreening";
import { canQuickAdd, useCardAddToCart } from "./useCardAddToCart";
import "./Card.scss";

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
}

// At least 2x the 195px display width for high-DPI screens.
const CARD_IMAGE_WIDTH = 400;
const CARD_IMAGE_SRCSET = [240, CARD_IMAGE_WIDTH];

const Card = ({
  item,
  storeName,
  shareToken,
  priority = false,
  quickAdd = false,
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

  return (
    <Link
      className="link"
      to={productPath}
      {...prefetchRouteOnIntent(productPath)}
    >
      <div className="card">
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
          {quickAdd && canQuickAdd(item) && (
            <QuickAddButton item={item} shareToken={shareToken} />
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
          <h3>$USDC{formatUsdc(item.price)}</h3>
        </div>
      </div>
    </Link>
  );
};

const QuickAddButton = ({
  item,
  shareToken,
}: {
  item: CardProduct;
  shareToken?: string;
}) => {
  const { t } = useTranslation();
  const {
    addFromCard,
    busy,
    needsChoice,
    hasPendingProduct,
    startNewCart,
    dismissNewCart,
  } = useCardAddToCart(item, shareToken);
  return (
    <>
      <button
        type="button"
        className="cardAdd"
        disabled={busy}
        aria-label={`${needsChoice ? t("card.chooseOptions") : t("card.addToCart")}: ${item.title}`}
        onClick={(event) => {
          // The card is a link to the product page; this button is not.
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
      {hasPendingProduct && (
        <NewCartDialog onClose={dismissNewCart} onConfirm={startNewCart} />
      )}
    </>
  );
};

export default Card;
