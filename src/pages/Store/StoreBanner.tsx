import FlagOutlinedIcon from "@mui/icons-material/FlagOutlined";
import MessageOutlinedIcon from "@mui/icons-material/MessageOutlined";
import Skeleton from "react-loading-skeleton";
import DonateLauncher from "../../components/Donate/DonateLauncher";
import WishlistFavoriteButton from "../../components/WishlistFavoriteButton/WishlistFavoriteButton";
import { cloudinarySrcSet, cloudinaryUrl } from "../../lib/cloudinaryImage";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";

export interface StoreBannerData {
  id?: string | number;
  tenantSlug?: string;
  name?: string;
  bannerUrl?: string | null;
  logoUrl?: string | null;
  description?: string | null;
  locationCity?: string | null;
  locationCountry?: string | null;
  area?: { name: string };
  areas?: Array<{ name: string }>;
  acceptsDonations?: boolean;
  donationReason?: string | null;
}

interface StoreBannerProps {
  store?: StoreBannerData | null;
  canReport: boolean;
  onMessage: () => void;
  onReport: () => void;
}

export default function StoreBanner({
  store,
  canReport,
  onMessage,
  onReport,
}: StoreBannerProps) {
  const { t } = useTranslation();
  return (
    <div className="storeBanner">
      {store?.bannerUrl && (
        <img
          className="storeBannerImage"
          src={cloudinaryUrl(store.bannerUrl, 1600)}
          srcSet={cloudinarySrcSet(store.bannerUrl, [800, 1200, 1600])}
          sizes="100vw"
          alt=""
          aria-hidden="true"
          loading="eager"
          fetchPriority="high"
          decoding="async"
        />
      )}
      <div className="storeBannerContent">
        {store?.logoUrl && (
          <img
            className="storeLogo"
            src={cloudinaryUrl(store.logoUrl, 128)}
            alt={store.name || ""}
            loading="eager"
            fetchPriority={store?.bannerUrl ? "auto" : "high"}
            width={64}
            height={64}
          />
        )}
        <div>
          <h1>{store?.name || <Skeleton width={220} />}</h1>
          {store?.description && <p>{store.description}</p>}
          <div className="storeContactActions">
            <button
              type="button"
              className="storeContact storeContactTrigger"
              onClick={onMessage}
              disabled={!store?.id}
            >
              <MessageOutlinedIcon fontSize="inherit" />{" "}
              {t("store.messageMerchant")}
            </button>
          </div>
        </div>
        <div className="storeBannerActions">
          {store?.tenantSlug && (
            <WishlistFavoriteButton
              className="wishlistFavoriteToggle--store"
              item={{
                type: "store",
                id: store.tenantSlug,
                tenantSlug: store.tenantSlug,
                name: store.name || "",
                description: store.description || null,
                logoUrl: store.logoUrl || null,
                bannerUrl: store.bannerUrl || null,
                location:
                  [store.locationCity, store.locationCountry]
                    .filter(Boolean)
                    .join(", ") || t("pagesText.wishlist.marketplace"),
                areaName: store.area?.name ?? store.areas?.[0]?.name ?? null,
              }}
            />
          )}
          {store?.id && store.acceptsDonations && (
            <div className="storeDonation">
              <DonateLauncher
                store={{ id: store.id, name: store.name || "" }}
              />
              {store.donationReason && <span>{store.donationReason}</span>}
            </div>
          )}
          {/* The API rejects reports made by the store's own owner. */}
          {canReport && (
            <button type="button" className="reportTrigger" onClick={onReport}>
              <FlagOutlinedIcon fontSize="inherit" /> {t("store.report")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
