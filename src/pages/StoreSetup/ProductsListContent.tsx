import type { MutableRefObject, ReactNode } from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { Link } from "react-router-dom";
import { Alert } from "@mui/material";
import PanelSkeleton from "../../components/PanelSkeleton/PanelSkeleton";
import ConfirmDialog from "../../components/ConfirmDialog/ConfirmDialog";
import { ProductListSearch } from "./ProductsListExtras";
import ArchivedProducts from "./ArchivedProducts";
import DraftProductsPanel from "./DraftProductsPanel";
import ProductsListTabs from "./ProductsListTabs";
import type {
  ProductItem,
  ProductTab,
  ProductTabFlags,
} from "./productListTypes";

interface ProductsListContentProps {
  tab: ProductTab;
  setTab: (tab: ProductTab) => void;
  tabRefs: MutableRefObject<Record<ProductTab, HTMLButtonElement | null>>;
  error: string | null;
  loadError: string | null;
  onRetry: () => void;
  isFetching: boolean;
  products: ProductItem[] | null;
  search: string;
  onSearchChange: (value: string) => void;
  debouncedSearch: string;
  filteredOwned: ProductItem[];
  filteredShared: ProductItem[];
  renderTable: (items: ProductItem[], mode?: "owned" | "shared") => ReactNode;
  sharedByMeContent: ReactNode;
  failedTab: boolean;
  hasMore: ProductTabFlags;
  loadingMore: boolean;
  onLoadMore: () => void;
  pendingDelete: ProductItem | null;
  isDeleting: boolean;
  onDelete: () => void;
  onCloseDelete: () => void;
}

export default function ProductsListContent({
  tab,
  setTab,
  tabRefs,
  error,
  loadError,
  onRetry,
  isFetching,
  products,
  search,
  onSearchChange,
  debouncedSearch,
  filteredOwned,
  filteredShared,
  renderTable,
  sharedByMeContent,
  failedTab,
  hasMore,
  loadingMore,
  onLoadMore,
  pendingDelete,
  isDeleting,
  onDelete,
  onCloseDelete,
}: ProductsListContentProps) {
  const { t } = useTranslation();
  const moreAvailable =
    tab === "owned"
      ? hasMore.owned
      : tab === "shared"
        ? hasMore.shared
        : tab === "sharedByMe"
          ? hasMore.sharedByMe
          : false;

  return (
    <div className="storeSetupPanel storeSetupProducts">
      <div className="storeSetupPanelHeader">
        <h2>{t("merchant.productsListContent.products")}</h2>
        <Link
          to="/account/store/products/new"
          className="storeSetupProductsAdd"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 14 14"
            fill="none"
            aria-hidden="true"
            focusable="false"
          >
            <path
              d="M7 1.5v11M1.5 7h11"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
          {t("merchant.productsListContent.addProduct")}
        </Link>
      </div>
      <ProductsListTabs tab={tab} setTab={setTab} tabRefs={tabRefs} />

      {(error || loadError) && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error || loadError}{" "}
          {loadError && (
            <button type="button" onClick={onRetry} disabled={isFetching}>
              {isFetching
                ? t("merchant.productsListContent.retrying")
                : t("merchant.productsListContent.retry")}
            </button>
          )}
        </Alert>
      )}

      {products !== null && tab !== "archived" && (
        <ProductListSearch value={search} onChange={onSearchChange} />
      )}

      {tab === "archived" ? (
        <ArchivedProducts />
      ) : failedTab ? null : products === null ? (
        !error && <PanelSkeleton />
      ) : tab === "owned" ? (
        renderTable(filteredOwned, "owned")
      ) : tab === "drafts" ? (
        <DraftProductsPanel search={debouncedSearch} />
      ) : tab === "shared" ? (
        renderTable(filteredShared, "shared")
      ) : (
        sharedByMeContent
      )}

      {!failedTab &&
        products !== null &&
        tab !== "archived" &&
        tab !== "drafts" &&
        moreAvailable && (
          <button
            type="button"
            className="storeSetupLoadMore"
            onClick={onLoadMore}
            disabled={loadingMore}
          >
            {loadingMore
              ? t("merchant.productsListContent.loading")
              : t("merchant.productsListContent.loadMoreProducts")}
          </button>
        )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={t("merchant.productsListContent.archiveThisProduct")}
        message={
          pendingDelete?.title
            ? `"${pendingDelete.title}" will be hidden from your storefront. Existing orders and tickets are kept, and buyers who already paid can still use them.`
            : "This product will be hidden from your storefront. Existing orders and tickets are kept, and buyers who already paid can still use them."
        }
        confirmLabel={t("merchant.productsListContent.archiveProduct")}
        busy={isDeleting}
        onConfirm={onDelete}
        onClose={onCloseDelete}
      />
    </div>
  );
}
