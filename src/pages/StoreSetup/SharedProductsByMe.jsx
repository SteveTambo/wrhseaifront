// @ts-nocheck
import { cloudinaryUrl } from "../../lib/cloudinaryImage";
import React from "react";
import { CircularProgress } from "@mui/material";
import { formatUsdc } from "../../lib/money";
import { ProductsTable } from "./ProductsListViews";

const getShareInitials = (username = "?") =>
  username
    .trim()
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase() || "?";

export const SharedProductsByMe = ({
  items,
  tab,
  search,
  settledSearch = search,
  unsharingKeys,
  handleUnshare,
}) => {
  if (items.length === 0) {
    return (
      <ProductsTable
        items={items}
        mode="sharedByMe"
        search={search}
        settledSearch={settledSearch}
        tab={tab}
      />
    );
  }

  return (
    <div className="storeSetupSharedProducts" key={`${tab}-${settledSearch}`}>
      <div className="storeSetupSharedProductsIntro">
        <span
          className="storeSetupSharedProductsIntroGraphic"
          aria-hidden="true"
        >
          <svg width="34" height="34" viewBox="0 0 34 34" fill="none">
            <rect
              x="3"
              y="9"
              width="15"
              height="18"
              rx="3"
              stroke="currentColor"
              strokeWidth="1.8"
            />
            <path
              d="M7 14h7M7 18h7M7 22h4"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <circle
              cx="24.5"
              cy="10"
              r="4.5"
              fill="var(--color-paper)"
              stroke="currentColor"
              strokeWidth="1.8"
            />
            <circle
              cx="27"
              cy="24"
              r="4.5"
              fill="var(--color-paper)"
              stroke="currentColor"
              strokeWidth="1.8"
            />
            <path
              d="m18 13 3-1.5M18 23l4.5.5"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
        </span>
        <div>
          <strong>Shared access</strong>
          <span>Each product is shown once with everyone who can scan it.</span>
        </div>
      </div>
      <div className="storeSetupSharedProductGrid">
        {items.map((product) => {
          const recipients = Array.isArray(product.sharedWith)
            ? product.sharedWith
            : product.sharedWith
              ? [{ username: product.sharedWith }]
              : [];
          return (
            <article className="storeSetupSharedProductCard" key={product.id}>
              <div className="storeSetupSharedProductVisual">
                {product.img ? (
                  <img
                    src={cloudinaryUrl(product.img, 144)}
                    alt=""
                    loading="lazy"
                  />
                ) : (
                  <span className="storeSetupThumbEmpty" aria-hidden="true" />
                )}
                <span
                  className="storeSetupSharedProductLinkGraphic"
                  aria-hidden="true"
                >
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
                      ${formatUsdc(product.price)} · {product.quantity ?? "—"}{" "}
                      available
                    </p>
                  </div>
                  <span className="storeSetupSharedProductBadge">
                    {recipients.length}
                  </span>
                </div>
                <div className="storeSetupSharedRecipients">
                  <span className="storeSetupSharedRecipientsLabel">
                    Shared with
                  </span>
                  <ul>
                    {recipients.map((recipient, index) => (
                      <li
                        key={recipient.id || `${recipient.username}-${index}`}
                      >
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
                          disabled={
                            !recipient.id ||
                            unsharingKeys.includes(
                              `${product.id}:${recipient.id}`,
                            )
                          }
                          onClick={() => handleUnshare(product, recipient)}
                        >
                          {unsharingKeys.includes(
                            `${product.id}:${recipient.id}`,
                          ) ? (
                            <CircularProgress
                              size={11}
                              aria-label="Removing share"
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
                    ))}
                  </ul>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
