import { CircularProgress } from "@mui/material";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { cloudinaryUrl } from "../../lib/cloudinaryImage";
import { formatUsdc } from "../../lib/money";
import type { ProductItem } from "./productListTypes";

export type SharedRecipient = {
  id?: string | number;
  username?: string;
};

interface SharedProductCardProps {
  product: ProductItem;
  recipients: SharedRecipient[];
  unsharingKeys: string[];
  handleUnshare: (
    product: ProductItem,
    recipient: SharedRecipient,
  ) => void | Promise<void>;
}

function getShareInitials(username = "?"): string {
  return (
    username
      .trim()
      .split(/[\s._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "?"
  );
}

export default function SharedProductCard({
  product,
  recipients,
  unsharingKeys,
  handleUnshare,
}: SharedProductCardProps) {
  const { t } = useTranslation();
  return (
    <article className="storeSetupSharedProductCard" key={product.id}>
      <div className="storeSetupSharedProductVisual">
        {product.img ? (
          <img src={cloudinaryUrl(product.img, 144)} alt="" loading="lazy" />
        ) : (
          <span className="storeSetupThumbEmpty" aria-hidden="true" />
        )}
        <span className="storeSetupSharedProductLinkGraphic" aria-hidden="true">
          <svg width="42" height="24" viewBox="0 0 42 24" fill="none">
            <path
              d="M2 12h35M30 5l7 7-7 7"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      </div>
      <div className="storeSetupSharedProductDetails">
        <div className="storeSetupSharedProductHeading">
          <div className="storeSetupSharedProductTitleWrap">
            <h3 title={product.title}>{product.title}</h3>
            <p>
              ${formatUsdc(product.price)} · {product.quantity ?? "N/A"}{" "}
              available
            </p>
          </div>
          <span className="storeSetupSharedProductBadge">
            {recipients.length}
          </span>
        </div>
        <div className="storeSetupSharedRecipients">
          <span className="storeSetupSharedRecipientsLabel">
            {t("merchant.sharedProductCard.sharedWith")}
          </span>
          <ul>
            {recipients.map((recipient, index) => {
              const key = `${product.id}:${recipient.id}`;
              const isUnsharing = unsharingKeys.includes(key);
              return (
                <li key={recipient.id || `${recipient.username}-${index}`}>
                  <span
                    className={`storeSetupSharedAvatar storeSetupSharedAvatar--${index % 4}`}
                    aria-hidden="true"
                  >
                    {getShareInitials(recipient.username)}
                  </span>
                  <span>{recipient.username}</span>
                  <button
                    type="button"
                    className="storeSetupSharedRecipientRemove"
                    aria-label={`Remove ${recipient.username} from ${product.title}`}
                    title={`Remove ${recipient.username}`}
                    disabled={!recipient.id || isUnsharing}
                    onClick={() => {
                      void handleUnshare(product, recipient);
                    }}
                  >
                    {isUnsharing ? (
                      <CircularProgress
                        size={11}
                        aria-label={t(
                          "merchant.sharedProductCard.removingShare",
                        )}
                      />
                    ) : (
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 12 12"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path
                          d="m3 3 6 6m0-6L3 9"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                        />
                      </svg>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </article>
  );
}
