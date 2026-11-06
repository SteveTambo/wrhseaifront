import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "../../../i18n";
import "../../../i18n/lazy";
import { useQueryClient } from "@tanstack/react-query";
import { useSelector } from "react-redux";
import { useSearchParams } from "react-router-dom";
import { accountScopedPrefixPredicate } from "../../../lib/accountQueryScope";
import { markOrdersSeen } from "../../../lib/orderNotifications";
import { selectCurrentUser } from "../../../redux/authSlice";
import { isScanSupported } from "../../../components/TicketScanner/TicketScanner";
import { useOptionalStoreSession } from "../StoreSessionContext";
import { useOrdersPageData } from "./useOrdersData";
import useOrdersListActions from "../useOrdersListActions";

const PAGE_SIZE = 10;
const SEARCH_DEBOUNCE_MS = 350;
const ORDER_FILTERS = ["ALL", "PLACED", "DELIVERED", "OVERSOLD"] as const;
export type OrdersListOrderFilter = (typeof ORDER_FILTERS)[number];

export function isOrdersListOrderFilter(
  value: string,
): value is OrdersListOrderFilter {
  return ORDER_FILTERS.includes(value as OrdersListOrderFilter);
}

export function useOrdersListPage() {
  const { t } = useTranslation();
  const session = useOptionalStoreSession();
  const teamAccess = session?.teamAccess === true;
  const showScannedBy = teamAccess || session?.assignedWork === true;
  const teamTenantSlug = teamAccess ? session.tenantSlug : undefined;
  const currentUser = useSelector(selectCurrentUser);
  const queryClient = useQueryClient();
  const [actionError, setActionError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<OrdersListOrderFilter>("ALL");
  const [scanSupported] = useState(isScanSupported);
  const [searchParams, setSearchParams] = useSearchParams();
  const reloadOrders = () =>
    queryClient.invalidateQueries({
      predicate: accountScopedPrefixPredicate("merchant-orders", currentUser),
    });
  const actions = useOrdersListActions(reloadOrders, setPage, setActionError);
  const setCodeInput = actions.setCodeInput;

  useEffect(() => {
    const next = searchInput.trim();
    if (next === search) return undefined;
    const timer = setTimeout(() => {
      setSearch(next);
      setPage(1);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchInput, search]);

  const orderParams = useMemo(
    () => ({
      teamTenantSlug,
      status: filter === "ALL" ? undefined : filter,
      page,
      pageSize: PAGE_SIZE,
      search,
      archived: actions.archived,
    }),
    [filter, page, search, actions.archived, teamTenantSlug],
  );
  const ordersQuery = useOrdersPageData(orderParams);
  const orders = ordersQuery.data?.orders ?? null;
  const updating = ordersQuery.isPlaceholderData;
  const totalCount = ordersQuery.data?.totalCount ?? 0;
  const error =
    actionError ||
    (ordersQuery.error?.message ? ordersQuery.error.message : null);

  useEffect(() => {
    if (updating || !ordersQuery.data || page <= 1) return;
    if (ordersQuery.data.orders.length === 0 && totalCount > 0)
      setPage(Math.max(1, Math.ceil(totalCount / PAGE_SIZE)));
  }, [updating, ordersQuery.data, page, totalCount]);

  useEffect(() => {
    if (ordersQuery.data) markOrdersSeen(currentUser?.id);
  }, [ordersQuery.data, currentUser?.id]);

  useEffect(() => {
    const fromLink = searchParams.get("code");
    if (!fromLink) return;
    setCodeInput(fromLink);
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams, setCodeInput]);

  const handleFilterChange = (value: string) => {
    if (!isOrdersListOrderFilter(value)) return;
    setActionError(null);
    setFilter(value);
    setPage(1);
  };

  const showFallback =
    ordersQuery.isPending && !ordersQuery.data && !error ? true : false;

  return {
    PAGE_SIZE,
    actions,
    currentUser,
    error,
    filter,
    handleFilterChange,
    orders,
    ordersQuery,
    page,
    scanSupported,
    search,
    searchInput,
    setPage,
    setSearchInput,
    showFallback,
    showScannedBy,
    t,
    teamAccess,
    totalCount,
    updating,
  };
}
