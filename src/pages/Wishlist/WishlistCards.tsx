import { Link } from "react-router-dom";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import FolderOutlinedIcon from "@mui/icons-material/FolderOutlined";
import KeyboardArrowDownRoundedIcon from "@mui/icons-material/KeyboardArrowDownRounded";
import CircularProgress from "@mui/material/CircularProgress";
import {
  type WishlistProductGroup,
  type WishlistProductItem,
  type WishlistStoreItem,
} from "../../api/wishlistApi";
import WishlistFavoriteButton from "../../components/WishlistFavoriteButton/WishlistFavoriteButton";
import i18n, { useTranslation } from "../../i18n";
import "../../i18n/lazy";

export function formatPrice(price: number): string {
  return new Intl.NumberFormat(i18n.language, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(price);
}

export function formatSavedAt(savedAt: string): string {
  return new Intl.DateTimeFormat(i18n.language, {
    month: "short",
    day: "numeric",
  }).format(new Date(savedAt));
}

export function WishlistProductCard({
  item,
  groups,
  onGroupChange,
  updatingGroup,
  groupChangeDisabled,
}: {
  item: WishlistProductItem;
  groups: WishlistProductGroup[];
  onGroupChange: (groupId: string) => void;
  updatingGroup: boolean;
  groupChangeDisabled: boolean;
}) {
  const { t } = useTranslation();
  const hasPriceDrop = item.oldPrice !== null && item.oldPrice > item.price;
  const inStock =
    item.availability === "IN_STOCK" ||
    (item.availability === undefined && (item.quantity ?? 0) > 0);
  const outOfStock =
    item.availability === "OUT_OF_STOCK" ||
    (item.availability === undefined && item.quantity === 0);
  const availabilityLabel = inStock
    ? typeof item.quantity === "number"
      ? t("pagesText.wishlist.inStockCount", { count: item.quantity })
      : t("pagesText.wishlist.available")
    : outOfStock
      ? t("pagesText.wishlist.outOfStock")
      : t("pagesText.wishlist.stockUnknown");
  const productPath = `/product/${encodeURIComponent(item.id)}`;
  const generalGroupId = groups.find((group) => group.name === "General")?.id;

  return (
    <article
      className={`wishlistCard${updatingGroup ? " wishlistCard--moving" : ""}`}
      aria-busy={updatingGroup}
    >
      <Link to={productPath} className="wishlistCardLink">
        <div className="wishlistCardImage">
          {item.image && (
            <img src={item.image} alt={item.imageAlt} loading="lazy" />
          )}
          <span className="wishlistCategory">{item.category}</span>
          {hasPriceDrop && (
            <span className="wishlistPriceDrop">
              {t("pagesText.wishlist.priceDrop")}
            </span>
          )}
        </div>
        <div className="wishlistCardBody">
          <div className="wishlistCardMeta">
            <span>{item.storeName}</span>
            <span>{item.location}</span>
          </div>
          <h3>{item.title}</h3>
          <div className="wishlistCardBottom">
            <div className="wishlistPrice">
              <strong>{formatPrice(item.price)} USDC</strong>
              {hasPriceDrop && item.oldPrice !== null && (
                <del>{formatPrice(item.oldPrice)} USDC</del>
              )}
            </div>
            <span
              className={`wishlistAvailability${outOfStock ? " wishlistAvailability--outOfStock" : ""}${!inStock && !outOfStock ? " wishlistAvailability--unknown" : ""}`}
            >
              <i aria-hidden="true" />
              {availabilityLabel}
            </span>
          </div>
          <p className="wishlistSavedAt">
            {t("pagesText.wishlist.savedAt", {
              time: formatSavedAt(item.savedAt),
            })}
          </p>
        </div>
      </Link>
      <div className="wishlistCardGroupBody">
        <label className="wishlistProductGroupControl">
          <span className="wishlistProductGroupLabel">
            <FolderOutlinedIcon aria-hidden="true" />
            {t("pagesText.wishlist.productGroup")}
          </span>
          <span className="wishlistProductGroupSelect">
            <select
              aria-label={t("pagesText.wishlist.moveToGroup", {
                name: item.title,
              })}
              value={item.groupId ?? generalGroupId ?? ""}
              onChange={(event) => onGroupChange(event.target.value)}
              disabled={groupChangeDisabled}
              aria-busy={updatingGroup}
            >
              {groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name}
                </option>
              ))}
            </select>
            {updatingGroup ? (
              <span
                className="wishlistGroupMoveProgress"
                role="status"
                aria-label={t("pagesText.wishlist.movingProduct")}
              >
                <CircularProgress size={15} aria-hidden="true" />
              </span>
            ) : (
              <KeyboardArrowDownRoundedIcon
                className="wishlistGroupSelectChevron"
                aria-hidden="true"
              />
            )}
          </span>
        </label>
      </div>
      <WishlistFavoriteButton
        className="wishlistFavoriteToggle--saved"
        item={item}
      />
    </article>
  );
}

export function WishlistStoreCard({ item }: { item: WishlistStoreItem }) {
  const { t } = useTranslation();
  const storePath = `/store/${item.tenantSlug}`;
  return (
    <article className="wishlistStoreCard">
      <Link to={storePath} className="wishlistStoreCardLink">
        <div className="wishlistStoreImage">
          {item.bannerUrl ? (
            <img src={item.bannerUrl} alt="" loading="lazy" />
          ) : item.logoUrl ? (
            <img src={item.logoUrl} alt="" loading="lazy" />
          ) : (
            <span className="wishlistStoreInitials" aria-hidden="true">
              {item.name
                .split(/\s+/)
                .filter(Boolean)
                .slice(0, 2)
                .map((part) => part[0])
                .join("")
                .toUpperCase()}
            </span>
          )}
          <span className="wishlistCategory">
            {t("pagesText.wishlist.independentStore")}
          </span>
        </div>
        <div className="wishlistStoreBody">
          <span className="wishlistStoreLocation">{item.location}</span>
          <h3>{item.name}</h3>
          {item.description && <p>{item.description}</p>}
          <div className="wishlistStoreFooter">
            <span>
              {t("pagesText.wishlist.savedAt", {
                time: formatSavedAt(item.savedAt),
              })}
            </span>
            <span className="wishlistStoreVisit">
              {t("pagesText.wishlist.visitStore")}
              <ArrowForwardRoundedIcon aria-hidden="true" />
            </span>
          </div>
        </div>
      </Link>
      <WishlistFavoriteButton
        className="wishlistFavoriteToggle--saved"
        item={item}
      />
    </article>
  );
}
