import React from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert } from "@mui/material";
import PanelSkeleton from "../../components/PanelSkeleton/PanelSkeleton";
import { fetchArchivedProducts, restoreProduct } from "../../api/storeApi";
import { cloudinaryUrl } from "../../lib/cloudinaryImage";
import { formatUsdc } from "../../lib/money";
import { showToast } from "../../lib/toastStore";
import {
  useAccountQueryKey,
  accountScopedPrefixPredicate,
  accountScopedQueryKey,
} from "../../lib/accountQueryScope";
import { useSelector } from "react-redux";
import { selectCurrentUser } from "../../redux/authSlice";
import type { RootState } from "../../redux/store";
import { useAsyncAction } from "../../hooks/useAsyncAction";

type ArchivedProduct = Awaited<
  ReturnType<typeof fetchArchivedProducts>
>[number];

export const ARCHIVED_PRODUCTS_KEY = "merchant-archived-products";

// Products the merchant archived. They are hidden from the storefront but
// keep their orders and tickets; Restore puts one back on sale.
export default function ArchivedProducts() {
  const { t } = useTranslation();
  const currentUser = useSelector((state: RootState) =>
    selectCurrentUser(state),
  );
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: useAccountQueryKey([ARCHIVED_PRODUCTS_KEY]),
    queryFn: fetchArchivedProducts,
  });
  const [error, setError] = React.useState<string | null>(null);
  const [restoringId, setRestoringId] = React.useState<
    ArchivedProduct["id"] | null
  >(null);

  const [restore] = useAsyncAction(
    async (product: ArchivedProduct) => {
      setRestoringId(product.id);
      setError(null);
      try {
        await restoreProduct(product.id);
      } finally {
        setRestoringId(null);
      }
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: accountScopedQueryKey(currentUser, [ARCHIVED_PRODUCTS_KEY]),
        }),
        queryClient.invalidateQueries({
          predicate: accountScopedPrefixPredicate(
            "merchant-products-overview",
            currentUser,
          ),
        }),
        queryClient.invalidateQueries({ queryKey: ["products"] }),
      ]);
      showToast(`"${product.title}" is back on your storefront.`);
    },
    { onError: (_err, msg) => setError(msg) },
  );

  if (query.isError)
    return (
      <Alert severity="error" sx={{ mb: 2 }}>
        {t("merchant.archivedProducts.couldNotLoadArchivedProducts")}{" "}
        <button type="button" onClick={() => query.refetch()}>
          {t("merchant.archivedProducts.retry")}
        </button>
      </Alert>
    );
  if (query.isPending) return <PanelSkeleton />;

  const items = query.data ?? [];
  if (!items.length)
    return (
      <div className="storeSetupEmpty">
        <p>{t("merchant.archivedProducts.noArchivedProducts")}</p>
        <p>{t("merchant.archivedProducts.archivedProductsAreHiddenFrom")}</p>
      </div>
    );

  return (
    <div className="storeSetupFilteredContent">
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      <table className="storeSetupTable">
        <thead>
          <tr>
            <th className="storeSetupThumbCol">
              <span className="storeSetupVisuallyHidden">
                {t("merchant.archivedProducts.image")}
              </span>
            </th>
            <th className="storeSetupTitleCol">
              {t("merchant.archivedProducts.title")}
            </th>
            <th className="storeSetupPriceCol">
              {t("merchant.archivedProducts.priceUsdc")}
            </th>
            <th className="storeSetupActionsCol">
              <span className="storeSetupVisuallyHidden">
                {t("merchant.archivedProducts.actions")}
              </span>
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((p) => (
            <tr key={p.id}>
              <td className="storeSetupThumb" data-label="">
                <span className="storeSetupProductThumb">
                  {typeof p.img === "string" && p.img ? (
                    <img
                      src={cloudinaryUrl(p.img, 144)}
                      alt=""
                      loading="lazy"
                    />
                  ) : (
                    <span className="storeSetupThumbEmpty" />
                  )}
                </span>
              </td>
              <td className="storeSetupTitleCol" data-label="">
                <span className="storeSetupProductTitle" title={p.title}>
                  {p.title}
                </span>
                {Boolean(p.archivedAt) && (
                  <div className="storeSetupProductMeta">
                    <span>
                      {t("merchant.archivedProducts.archived")}{" "}
                      {new Date(p.archivedAt as string).toLocaleDateString()}
                    </span>
                  </div>
                )}
              </td>
              <td
                className="storeSetupPriceCol"
                data-label={t("merchant.archivedProducts.price")}
              >
                ${formatUsdc(p.price)}
              </td>
              <td className="storeSetupActionsCol" data-label="">
                <div className="storeSetupRowActions">
                  <button
                    type="button"
                    onClick={() => restore(p)}
                    disabled={restoringId === p.id}
                  >
                    {restoringId === p.id
                      ? t("merchant.archivedProducts.restoring")
                      : t("merchant.archivedProducts.restore")}
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
