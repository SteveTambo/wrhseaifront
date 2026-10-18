import FlagOutlinedIcon from "@mui/icons-material/FlagOutlined";
import MessageOutlinedIcon from "@mui/icons-material/MessageOutlined";
import Skeleton from "react-loading-skeleton";
import DonateLauncher from "../../components/Donate/DonateLauncher";
import { cloudinarySrcSet, cloudinaryUrl } from "../../lib/cloudinaryImage";

/** @typedef {{id?: string|number, name?: string, bannerUrl?: string|null, logoUrl?: string|null, description?: string|null, acceptsDonations?: boolean, donationReason?: string|null}} StoreBannerData */

/** @param {{store?: StoreBannerData|null, canReport: boolean, onMessage: () => void, onReport: () => void}} props */
export default function StoreBanner({ store, canReport, onMessage, onReport }) {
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
            loading="lazy"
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
              <MessageOutlinedIcon fontSize="inherit" /> Message merchant
            </button>
          </div>
        </div>
        <div className="storeBannerActions">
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
              <FlagOutlinedIcon fontSize="inherit" /> Report
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
