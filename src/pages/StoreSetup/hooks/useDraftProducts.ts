import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  deleteProduct,
  fetchMyProducts,
  publishProductDraft,
} from "../../../api/storeApi";
import { apiErrorMessage } from "../../../lib/apiErrorMessage";
import {
  useAccountQueryKey,
  accountScopedPrefixPredicate,
  accountScopedQueryKey,
} from "../../../lib/accountQueryScope";
import { useSelector } from "react-redux";
import { selectCurrentUser } from "../../../redux/authSlice";
import type { RootState } from "../../../redux/store";
import { PRODUCTS_PAGE_SIZE } from "./useProductsListData";
import { ARCHIVED_PRODUCTS_KEY } from "../ArchivedProducts";
import type { ProductItem } from "../productListTypes";

export type DraftProduct = ProductItem & { title?: string };

export default function useDraftProducts(search: string) {
  const currentUser = useSelector((state: RootState) =>
    selectCurrentUser(state),
  );
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: useAccountQueryKey(["merchant-product-drafts", search]),
    queryFn: () =>
      fetchMyProducts({
        pageSize: PRODUCTS_PAGE_SIZE,
        search,
        status: "draft",
      }),
    retry: false,
  });
  const [items, setItems] = useState<DraftProduct[]>([]);
  const [pendingPublish, setPendingPublish] = useState<DraftProduct | null>(
    null,
  );
  const [pendingArchive, setPendingArchive] = useState<DraftProduct | null>(
    null,
  );
  const [busyId, setBusyId] = useState<string | number | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setItems((query.data ?? []) as DraftProduct[]), [query.data]);

  const refreshRelatedLists = async () => {
    const merchantOverviewPredicate = accountScopedPrefixPredicate(
      "merchant-products-overview",
      currentUser,
    );
    await Promise.all([
      query.refetch(),
      queryClient.invalidateQueries({
        predicate: merchantOverviewPredicate,
      }),
      queryClient.invalidateQueries({ queryKey: ["products"] }),
    ]);
  };

  const publish = async () => {
    if (!pendingPublish || busyId !== null) return;
    const draft = pendingPublish;
    setBusyId(draft.id);
    setError(null);
    try {
      await publishProductDraft(draft.id);
      setItems((current) => current.filter((item) => item.id !== draft.id));
      setPendingPublish(null);
      await refreshRelatedLists();
    } catch (caught) {
      setError(apiErrorMessage(caught, "Could not publish this draft."));
    } finally {
      setBusyId(null);
    }
  };

  const archive = async () => {
    if (!pendingArchive || busyId !== null) return;
    const draft = pendingArchive;
    setBusyId(draft.id);
    setError(null);
    try {
      await deleteProduct(draft.id);
      setItems((current) => current.filter((item) => item.id !== draft.id));
      setPendingArchive(null);
      await Promise.all([
        refreshRelatedLists(),
        queryClient.invalidateQueries({
          queryKey: accountScopedQueryKey(currentUser, [ARCHIVED_PRODUCTS_KEY]),
        }),
      ]);
    } catch (caught) {
      setError(apiErrorMessage(caught, "Could not archive this draft."));
    } finally {
      setBusyId(null);
    }
  };

  const loadMore = async () => {
    const cursor = items.at(-1)?.id;
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    setError(null);
    try {
      const next = (await fetchMyProducts({
        pageSize: PRODUCTS_PAGE_SIZE,
        cursor,
        search,
        status: "draft",
      })) as DraftProduct[];
      setItems((current) => {
        const seen = new Set(current.map((item) => item.id));
        return [...current, ...next.filter((item) => !seen.has(item.id))];
      });
    } catch (caught) {
      setError(apiErrorMessage(caught, "Could not load more drafts."));
    } finally {
      setLoadingMore(false);
    }
  };

  return {
    archive,
    busyId,
    error,
    items,
    loadMore,
    loadingMore,
    pendingArchive,
    pendingPublish,
    publish,
    query,
    setPendingArchive,
    setPendingPublish,
  };
}
