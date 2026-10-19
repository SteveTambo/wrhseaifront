import { Link } from "react-router-dom";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { Alert } from "@mui/material";
import ConfirmDialog from "../../components/ConfirmDialog/ConfirmDialog";
import PanelSkeleton from "../../components/PanelSkeleton/PanelSkeleton";
import { archiveBlockedReason } from "../../lib/archiveEligibility";
import { cloudinaryUrl } from "../../lib/cloudinaryImage";
import { formatUsdc } from "../../lib/money";
import { PRODUCTS_PAGE_SIZE } from "./hooks/useProductsListData";
import useDraftProducts from "./hooks/useDraftProducts";

export default function DraftProductsPanel({ search }: { search: string }) {
  const { t } = useTranslation();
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
          {t("merchant.draftProductsPanel.couldNotLoadProductDrafts")}{" "}
          <button type="button" onClick={() => drafts.query.refetch()}>
            {t("merchant.draftProductsPanel.retry")}
          </button>
        </Alert>
      ) : drafts.items.length === 0 ? (
        <div className="storeSetupEmptyState storeSetupFilteredContent">
          <p className="storeSetupEmpty">
            {search
              ? t("merchant.draftProductsPanel.noDraftsMatchThatSearch")
              : t("merchant.draftProductsPanel.noDraftsYetDraftsCreated")}
          </p>
          {!search && (
            <Link
              to="/account/store/products/new"
              className="storeSetupEmptyCta"
            >
              {t("merchant.draftProductsPanel.addProduct")}
            </Link>
          )}
        </div>
      ) : (
        <div className="storeSetupFilteredContent">
          <table className="storeSetupTable storeSetupProductsTable storeSetupDraftsTable">
            <thead>
              <tr>
                <th>{t("merchant.draftProductsPanel.image")}</th>
                <th>{t("merchant.draftProductsPanel.title")}</th>
                <th>{t("merchant.draftProductsPanel.priceUsdc")}</th>
                <th>{t("merchant.draftProductsPanel.quantity")}</th>
                <th>{t("merchant.draftProductsPanel.actions")}</th>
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
                  <td
                    className="storeSetupTitleCol"
                    data-label={t("merchant.draftProductsPanel.title")}
                  >
                    <span className="storeSetupProductTitle">
                      {draft.title}
                    </span>
                    <div className="storeSetupProductMeta">
                      <span className="storeSetupProductTag">
                        {t("merchant.draftProductsPanel.draftPrivate")}
                      </span>
                    </div>
                  </td>
                  <td
                    className="storeSetupPriceCol"
                    data-label={t("merchant.draftProductsPanel.price")}
                  >
                    ${formatUsdc(draft.price)}
                  </td>
                  <td
                    className="storeSetupQtyCol"
                    data-label={t("merchant.draftProductsPanel.qty")}
                  >
                    {draft.quantity ?? "N/A"}
                  </td>
                  <td
                    className="storeSetupActionsCol"
                    data-label={t("merchant.draftProductsPanel.actions")}
                  >
                    <div className="storeSetupRowActions">
                      <Link to={`/account/store/products/${draft.id}/edit`}>
                        {t("merchant.draftProductsPanel.edit")}
                      </Link>
                      <button
                        type="button"
                        onClick={() => drafts.setPendingPublish(draft)}
                      >
                        {t("merchant.draftProductsPanel.publish")}
                      </button>
                      <button
                        type="button"
                        onClick={() => drafts.setPendingArchive(draft)}
                        disabled={Boolean(archiveBlockedReason(draft))}
                        title={archiveBlockedReason(draft) ?? undefined}
                      >
                        {t("merchant.draftProductsPanel.archive")}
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
          {drafts.loadingMore
            ? t("merchant.draftProductsPanel.loading")
            : t("merchant.draftProductsPanel.loadMoreDrafts")}
        </button>
      )}
      <ConfirmDialog
        open={Boolean(drafts.pendingPublish)}
        title={t("merchant.draftProductsPanel.publishThisDraft")}
        message={
          drafts.pendingPublish?.title
            ? `“${drafts.pendingPublish.title}” will become visible in your storefront.`
            : "This draft will become visible in your storefront."
        }
        confirmLabel={t("merchant.draftProductsPanel.publishDraft")}
        busy={drafts.busyId !== null}
        onConfirm={drafts.publish}
        onClose={() => drafts.setPendingPublish(null)}
      />
      <ConfirmDialog
        open={Boolean(drafts.pendingArchive)}
        title={t("merchant.draftProductsPanel.archiveThisDraft")}
        message={
          drafts.pendingArchive?.title
            ? `“${drafts.pendingArchive.title}” will be hidden from your storefront.`
            : "This draft will be hidden from your storefront."
        }
        confirmLabel={t("merchant.draftProductsPanel.archiveDraft")}
        busy={drafts.busyId !== null}
        onConfirm={drafts.archive}
        onClose={() => drafts.setPendingArchive(null)}
      />
    </>
  );
}
