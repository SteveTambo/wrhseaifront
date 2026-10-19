import { Link } from "react-router-dom";
import { MenuItem, Select } from "@mui/material";
import PushPinOutlinedIcon from "@mui/icons-material/PushPinOutlined";
import { cloudinaryUrl } from "../../lib/cloudinaryImage";
import { formatUsdc } from "../../lib/money";
import { archiveBlockedReason } from "../../lib/archiveEligibility";
import type { ProductItem, ProductTab, TeamMember } from "./productListTypes";

type ProductTableMode = "owned" | "shared" | "sharedByMe";

function sharedWithLabel(value: unknown): string | undefined {
  if (typeof value === "string") return value;
  if (!Array.isArray(value)) return undefined;
  return value
    .map((member) =>
      member && typeof member === "object" && "username" in member
        ? member.username
        : undefined,
    )
    .filter((name): name is string => typeof name === "string" && Boolean(name))
    .join(", ");
}

interface ProductsTableProps {
  items: ProductItem[];
  mode?: ProductTableMode;
  search?: string;
  settledSearch?: string;
  tab: ProductTab;
  shareSuccessId?: string | number | null;
  pinningId?: string | number | null;
  handleTogglePin?: (product: ProductItem) => void;
  isDeleting?: boolean;
  pendingDelete?: ProductItem | null;
  setPendingDelete?: (product: ProductItem | null) => void;
  shareTarget?: Record<string | number, string>;
  setShareTarget?: (
    update: (previous: Record<string, string>) => Record<string, string>,
  ) => void;
  teamMembers?: TeamMember[];
  sharingId?: string | number | null;
  handleShare?: (productId: string | number) => void;
}

function ProductMeta({ product }: { product: ProductItem }) {
  const hasMeta =
    product.type === "featured" ||
    Boolean(product.sharedBy) ||
    Boolean(product.isDraft);
  if (!hasMeta) return null;
  const sharedWith = sharedWithLabel(product.sharedWith);
  return (
    <div className="storeSetupProductMeta">
      {product.isDraft && (
        <span className="storeSetupProductTag">Draft · private</span>
      )}
      {product.type === "featured" && (
        <span className="storeSetupProductTag">Featured</span>
      )}
      {product.sharedBy && <span>Shared by {product.sharedBy}</span>}
      {sharedWith && <span>Shared with {sharedWith}</span>}
    </div>
  );
}

function ProductPrice({ price }: { price?: number | string }) {
  return (
    <td className="storeSetupPriceCol" data-label="Price">
      ${formatUsdc(price)}
    </td>
  );
}

function ProductsEmptyState({
  search,
  isSharedIncoming,
  isSharedOutgoing,
}: {
  search: string;
  isSharedIncoming: boolean;
  isSharedOutgoing: boolean;
}) {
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

function ProductActions({
  product,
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
}: {
  product: ProductItem;
  pinningId: string | number | null;
  handleTogglePin: (product: ProductItem) => void;
  isDeleting: boolean;
  pendingDelete: ProductItem | null;
  setPendingDelete: (product: ProductItem | null) => void;
  shareTarget: Record<string, string>;
  setShareTarget: ProductsTableProps["setShareTarget"];
  teamMembers: TeamMember[];
  sharingId: string | number | null;
  handleShare: (productId: string | number) => void;
}) {
  const blockedReason = archiveBlockedReason(product);
  return (
    <td className="storeSetupActionsCol" data-label="">
      <div className="storeSetupProductActions">
        <div className="storeSetupRowActions">
          <button
            type="button"
            role="switch"
            aria-checked={product.isPinned === true}
            aria-label={`${product.isPinned === true ? "Unpin" : "Pin"} ${product.title || "product"} to storefront`}
            className={`storeSetupPinToggle${product.isPinned === true ? " isPinned" : ""}`}
            disabled={pinningId === product.id || product.isDraft === true}
            title={
              product.isDraft ? "Publish this draft before pinning." : undefined
            }
            onClick={() => handleTogglePin(product)}
          >
            <PushPinOutlinedIcon fontSize="small" />
            <span>
              {pinningId === product.id
                ? "Saving..."
                : product.isPinned === true
                  ? "Pinned"
                  : "Pin to storefront"}
            </span>
          </button>
          <Link to={`/account/store/products/${product.id}/edit`}>Edit</Link>
          <button
            type="button"
            onClick={() =>
              setPendingDelete({ id: product.id, title: product.title })
            }
            disabled={
              (isDeleting && pendingDelete?.id === product.id) ||
              Boolean(blockedReason)
            }
            title={blockedReason ?? undefined}
          >
            {isDeleting && pendingDelete?.id === product.id
              ? "Archiving…"
              : "Archive"}
          </button>
        </div>
        <div className="storeSetupProductShare">
          <Select
            size="small"
            value={shareTarget[product.id] || ""}
            onChange={(event) =>
              setShareTarget?.((previous) => ({
                ...previous,
                [product.id]: String(event.target.value),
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
            className={`storeSetupProductShareBtn ${sharingId === product.id ? "isSharing" : ""}`}
            disabled={
              !shareTarget[product.id] ||
              sharingId === product.id ||
              product.isDraft === true
            }
            onClick={() => handleShare(product.id)}
          >
            {sharingId === product.id ? "Sharing…" : "Share"}
          </button>
        </div>
      </div>
    </td>
  );
}

function ProductTableRow({
  product,
  shareSuccess,
  isSharedIncoming,
  isSharedOutgoing,
  actions,
}: {
  product: ProductItem;
  shareSuccess: boolean;
  isSharedIncoming: boolean;
  isSharedOutgoing: boolean;
  actions: Omit<
    ProductsTableProps,
    "items" | "mode" | "search" | "settledSearch" | "tab"
  >;
}) {
  return (
    <tr className={shareSuccess ? "storeSetupShareSuccess" : ""}>
      <td className="storeSetupThumb" data-label="">
        <span className="storeSetupProductThumb">
          {product.img ? (
            <img src={cloudinaryUrl(product.img, 144)} alt="" loading="lazy" />
          ) : (
            <span className="storeSetupThumbEmpty" />
          )}
          {product.isPinned === true && (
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
        <span className="storeSetupProductTitle" title={product.title}>
          {product.title}
        </span>
        <ProductMeta product={product} />
      </td>
      <ProductPrice price={product.price} />
      <td className="storeSetupQtyCol" data-label="Qty">
        {product.quantity ?? "N/A"}
      </td>
      {!isSharedIncoming && !isSharedOutgoing && (
        <ProductActions
          product={product}
          pinningId={actions.pinningId ?? null}
          handleTogglePin={actions.handleTogglePin ?? (() => {})}
          isDeleting={actions.isDeleting ?? false}
          pendingDelete={actions.pendingDelete ?? null}
          setPendingDelete={actions.setPendingDelete ?? (() => {})}
          shareTarget={actions.shareTarget ?? {}}
          setShareTarget={actions.setShareTarget}
          teamMembers={actions.teamMembers ?? []}
          sharingId={actions.sharingId ?? null}
          handleShare={actions.handleShare ?? (() => {})}
        />
      )}
    </tr>
  );
}

export function ProductsTable({
  items,
  mode = "owned",
  search = "",
  settledSearch = search,
  tab,
  shareSuccessId,
  ...actions
}: ProductsTableProps) {
  const isSharedIncoming = mode === "shared";
  const isSharedOutgoing = mode === "sharedByMe";
  if (items.length === 0) {
    return (
      <ProductsEmptyState
        search={search}
        isSharedIncoming={isSharedIncoming}
        isSharedOutgoing={isSharedOutgoing}
      />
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
          {items.map((product) => (
            <ProductTableRow
              key={product.id}
              product={product}
              shareSuccess={shareSuccessId === product.id}
              isSharedIncoming={isSharedIncoming}
              isSharedOutgoing={isSharedOutgoing}
              actions={actions}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
