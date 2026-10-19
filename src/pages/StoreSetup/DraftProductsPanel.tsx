import { Link } from "react-router-dom";
import { Alert } from "@mui/material";
import ConfirmDialog from "../../components/ConfirmDialog/ConfirmDialog";
import PanelSkeleton from "../../components/PanelSkeleton/PanelSkeleton";
import { archiveBlockedReason } from "../../lib/archiveEligibility";
import { cloudinaryUrl } from "../../lib/cloudinaryImage";
import { formatUsdc } from "../../lib/money";
import { PRODUCTS_PAGE_SIZE } from "./hooks/useProductsListData";
import useDraftProducts from "./hooks/useDraftProducts";

export default function DraftProductsPanel({ search }: { search: string }) {
  const drafts = useDraftProducts(search);
  if (drafts.query.isLoading) return <PanelSkeleton />;

  return (
    <>
      {drafts.error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {drafts.error}
        </Alert>
      )}
      {drafts.query.isError ? (
        <Alert severity="error" sx={{ mb: 2 }}>
          Could not load product drafts.{" "}
          <button type="button" onClick={() => drafts.query.refetch()}>
            Retry
          </button>
        </Alert>
      ) : drafts.items.length === 0 ? (
        <div className="storeSetupEmptyState storeSetupFilteredContent">
          <p className="storeSetupEmpty">
            {search
              ? "No drafts match that search."
              : "No drafts yet. Drafts created by your AI integrations will appear here."}
          </p>
          {!search && (
            <Link
              to="/account/store/products/new"
              className="storeSetupEmptyCta"
            >
              Add product
            </Link>
          )}
        </div>
      ) : (
        <div className="storeSetupFilteredContent">
          <table className="storeSetupTable storeSetupProductsTable storeSetupDraftsTable">
            <thead>
              <tr>
                <th>Image</th>
                <th>Title</th>
                <th>Price (USDC)</th>
                <th>Quantity</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {drafts.items.map((draft) => (
                <tr key={draft.id}>
                  <td className="storeSetupThumb" data-label="">
                    <span className="storeSetupProductThumb">
                      {draft.img ? (
                        <img
                          src={cloudinaryUrl(draft.img, 144)}
                          alt=""
                          loading="lazy"
                        />
                      ) : (
                        <span className="storeSetupThumbEmpty" />
                      )}
                    </span>
                  </td>
                  <td className="storeSetupTitleCol" data-label="Title">
                    <span className="storeSetupProductTitle">
                      {draft.title}
                    </span>
                    <div className="storeSetupProductMeta">
                      <span className="storeSetupProductTag">
                        Draft · private
                      </span>
                    </div>
                  </td>
                  <td className="storeSetupPriceCol" data-label="Price">
                    ${formatUsdc(draft.price)}
                  </td>
                  <td className="storeSetupQtyCol" data-label="Qty">
                    {draft.quantity ?? "N/A"}
                  </td>
                  <td className="storeSetupActionsCol" data-label="Actions">
                    <div className="storeSetupRowActions">
                      <Link to={`/account/store/products/${draft.id}/edit`}>
                        Edit
                      </Link>
                      <button
                        type="button"
                        onClick={() => drafts.setPendingPublish(draft)}
                      >
                        Publish
                      </button>
                      <button
                        type="button"
                        onClick={() => drafts.setPendingArchive(draft)}
                        disabled={Boolean(archiveBlockedReason(draft))}
                        title={archiveBlockedReason(draft) ?? undefined}
                      >
                        Archive
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!drafts.query.isError && drafts.items.length >= PRODUCTS_PAGE_SIZE && (
        <button
          type="button"
          className="storeSetupLoadMore"
          onClick={drafts.loadMore}
          disabled={drafts.loadingMore}
        >
          {drafts.loadingMore ? "Loading…" : "Load more drafts"}
        </button>
      )}
      <ConfirmDialog
        open={Boolean(drafts.pendingPublish)}
        title="Publish this draft?"
        message={
          drafts.pendingPublish?.title
            ? `“${drafts.pendingPublish.title}” will become visible in your storefront.`
            : "This draft will become visible in your storefront."
        }
        confirmLabel="Publish draft"
        busy={drafts.busyId !== null}
        onConfirm={drafts.publish}
        onClose={() => drafts.setPendingPublish(null)}
      />
      <ConfirmDialog
        open={Boolean(drafts.pendingArchive)}
        title="Archive this draft?"
        message={
          drafts.pendingArchive?.title
            ? `“${drafts.pendingArchive.title}” will be hidden from your storefront.`
            : "This draft will be hidden from your storefront."
        }
        confirmLabel="Archive draft"
        busy={drafts.busyId !== null}
        onConfirm={drafts.archive}
        onClose={() => drafts.setPendingArchive(null)}
      />
    </>
  );
}
