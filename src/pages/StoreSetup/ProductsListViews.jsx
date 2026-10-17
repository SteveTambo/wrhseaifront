// @ts-nocheck
import { cloudinaryUrl } from "../../lib/cloudinaryImage";
import React from "react";
import { Link } from "react-router-dom";
import { MenuItem, Select } from "@mui/material";
import PushPinOutlinedIcon from "@mui/icons-material/PushPinOutlined";
import { formatUsdc } from "../../lib/money";
import { archiveBlockedReason } from "../../lib/archiveEligibility";

function ProductMeta({ product }) {
  if (!(product.type === "featured" || product.sharedBy || product.isDraft))
    return null;
  return (
    <div className="storeSetupProductMeta">
      {product.isDraft && (
        <span className="storeSetupProductTag">Draft · private</span>
      )}
      {product.type === "featured" && (
        <span className="storeSetupProductTag">Featured</span>
      )}
      {product.sharedBy && <span>Shared by {product.sharedBy}</span>}
      {product.sharedWith && <span>Shared with {product.sharedWith}</span>}
    </div>
  );
}

function ProductPrice({ price }) {
  return (
    <td className="storeSetupPriceCol" data-label="Price">
      ${formatUsdc(price)}
    </td>
  );
}

export const ProductsTable = ({
  items,
  mode = "owned",
  search,
  // The search the list was last fetched for. Keying on the raw input would
  // remount the whole table on every keystroke.
  settledSearch = search,
  tab,
  shareSuccessId,
  pinningId,
  handleTogglePin,
  isDeleting,
  pendingDelete,
  setPendingDelete,
  shareTarget,
  setShareTarget,
  teamMembers,
  sharingId,
  handleShare,
}) => {
  const isSharedIncoming = mode === "shared";
  const isSharedOutgoing = mode === "sharedByMe";

  if (items.length === 0) {
    const emptyCopy = search
      ? "No products match that search."
      : isSharedIncoming
        ? "No products shared with you yet."
        : isSharedOutgoing
          ? "You haven’t shared any products yet."
          : "No products yet. Add your first one to start selling.";

    return (
      <div className="storeSetupEmptyState storeSetupFilteredContent">
        <span className="storeSetupEmptyIcon" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
            <path
              d="M4 7.2 11 3.5l7 3.7v8.6L11 19.5l-7-3.7V7.2Z"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path
              d="M4 7.2 11 11m0 0 7-3.8M11 11v8.5"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </svg>
        </span>
        <p className="storeSetupEmpty">{emptyCopy}</p>
        {!search && !isSharedIncoming && !isSharedOutgoing && (
          <Link to="/account/store/products/new" className="storeSetupEmptyCta">
            Add product
          </Link>
        )}
      </div>
    );
  }

  return (
    <div key={`${tab}-${settledSearch}`} className="storeSetupFilteredContent">
      <table className="storeSetupTable storeSetupProductsTable">
        <thead>
          <tr>
            <th className="storeSetupThumbCol">
              <span className="storeSetupVisuallyHidden">Image</span>
            </th>
            <th className="storeSetupTitleCol">Title</th>
            <th className="storeSetupPriceCol">Price (USDC)</th>
            <th className="storeSetupQtyCol">Quantity</th>
            {!isSharedIncoming && !isSharedOutgoing && (
              <th className="storeSetupActionsCol">
                <span className="storeSetupVisuallyHidden">Actions</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {items.map((p) => (
            <tr
              key={p.id}
              className={
                shareSuccessId === p.id ? "storeSetupShareSuccess" : ""
              }
            >
              <td className="storeSetupThumb" data-label="">
                <span className="storeSetupProductThumb">
                  {p.img ? (
                    <img
                      src={cloudinaryUrl(p.img, 144)}
                      alt=""
                      loading="lazy"
                    />
                  ) : (
                    <span className="storeSetupThumbEmpty" />
                  )}
                  {p.isPinned === true && (
                    <span
                      className="storeSetupPinnedBadge"
                      title="Pinned to storefront"
                      aria-label="Pinned to storefront"
                    >
                      <PushPinOutlinedIcon fontSize="inherit" />
                    </span>
                  )}
                </span>
              </td>
              <td className="storeSetupTitleCol" data-label="">
                <span className="storeSetupProductTitle" title={p.title}>
                  {p.title}
                </span>
                <ProductMeta product={p} />
              </td>
              <ProductPrice price={p.price} />
              <td className="storeSetupQtyCol" data-label="Qty">
                {p.quantity ?? "—"}
              </td>
              {!isSharedIncoming && !isSharedOutgoing && (
                <td className="storeSetupActionsCol" data-label="">
                  <div className="storeSetupProductActions">
                    <div className="storeSetupRowActions">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={p.isPinned === true}
                        aria-label={`${p.isPinned === true ? "Unpin" : "Pin"} ${p.title || "product"} to storefront`}
                        className={`storeSetupPinToggle${p.isPinned === true ? " isPinned" : ""}`}
                        disabled={pinningId === p.id || p.isDraft === true}
                        title={
                          p.isDraft
                            ? "Publish this draft before pinning."
                            : undefined
                        }
                        onClick={() => handleTogglePin(p)}
                      >
                        <PushPinOutlinedIcon fontSize="small" />
                        <span>
                          {pinningId === p.id
                            ? "Saving..."
                            : p.isPinned === true
                              ? "Pinned"
                              : "Pin to storefront"}
                        </span>
                      </button>
                      <Link to={`/account/store/products/${p.id}/edit`}>
                        Edit
                      </Link>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingDelete({ id: p.id, title: p.title })
                        }
                        disabled={
                          (isDeleting && pendingDelete?.id === p.id) ||
                          Boolean(archiveBlockedReason(p))
                        }
                        title={archiveBlockedReason(p) ?? undefined}
                      >
                        {isDeleting && pendingDelete?.id === p.id
                          ? "Archiving…"
                          : "Archive"}
                      </button>
                    </div>
                    <div className="storeSetupProductShare">
                      <Select
                        size="small"
                        value={shareTarget[p.id] || ""}
                        onChange={(event) =>
                          setShareTarget((prev) => ({
                            ...prev,
                            [p.id]: event.target.value,
                          }))
                        }
                        displayEmpty
                        className="storeSetupProductSelect"
                        MenuProps={{
                          PaperProps: { className: "storeSetupProductMenu" },
                        }}
                      >
                        <MenuItem value="">
                          <em>Share with…</em>
                        </MenuItem>
                        {teamMembers.map((member) => (
                          <MenuItem
                            key={member.userId || member.id}
                            value={member.userId || member.id}
                          >
                            {member.username}
                          </MenuItem>
                        ))}
                      </Select>
                      <button
                        type="button"
                        className={`storeSetupProductShareBtn ${
                          sharingId === p.id ? "isSharing" : ""
                        }`}
                        disabled={
                          !shareTarget[p.id] ||
                          sharingId === p.id ||
                          p.isDraft === true
                        }
                        onClick={() => handleShare(p.id)}
                      >
                        {sharingId === p.id ? "Sharing…" : "Share"}
                      </button>
                    </div>
                  </div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
