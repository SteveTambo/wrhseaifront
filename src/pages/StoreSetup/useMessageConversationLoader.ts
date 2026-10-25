import { useEffect } from "react";
import i18n from "../../i18n";
import "../../i18n/lazy";
import {
  createMerchantConversation,
  createMerchantConversationForUser,
  fetchMerchantConversation,
  fetchMerchantConversations,
} from "../../api/merchantMessageApi";
import { markConversationReadQuietly } from "./markConversationReadQuietly";
import { markMerchantConversationSeen } from "../../lib/merchantNotifications";
import type {
  Conversation,
  ConversationSummary,
  EntityId,
} from "./messageTypes";

interface Options {
  page: number;
  pageSize: number;
  searchParams: URLSearchParams;
  userId?: EntityId;
  listRefresh: number;
  requestRetry: number;
  setLoading: (value: boolean) => void;
  setHasLoaded: (value: boolean) => void;
  setOpening: (value: boolean) => void;
  setError: (value: string | null) => void;
  setConversations: (items: ConversationSummary[]) => void;
  setTotalCount: (count: number) => void;
  setSelected: (conversation: Conversation | null) => void;
  setDraft: (value: string) => void;
  setPage: (value: number) => void;
  selectedIdRef: { current: EntityId | null };
  selectionRequestRef: { current: number };
  autoSelectOnPageLoadRef: { current: boolean };
  listRequestRef: { current: number };
  handledRequestRef: { current: string | null };
  draftsRef: { current: Map<EntityId, string> };
}

export default function useMessageConversationLoader(options: Options) {
  const {
    page,
    pageSize,
    searchParams,
    userId,
    listRefresh,
    requestRetry,
    setLoading,
    setHasLoaded,
    setOpening,
    setError,
    setConversations,
    setTotalCount,
    setSelected,
    setDraft,
    setPage,
    selectedIdRef,
    selectionRequestRef,
    autoSelectOnPageLoadRef,
    listRequestRef,
    handledRequestRef,
    draftsRef,
  } = options;

  useEffect(() => {
    let cancelled = false;
    const openConversation = async (target: ConversationSummary) => {
      setOpening(true);
      const requestId = ++selectionRequestRef.current;
      const opened = await fetchMerchantConversation(target.id);
      if (!cancelled && requestId === selectionRequestRef.current) {
        selectedIdRef.current = target.id;
        autoSelectOnPageLoadRef.current = false;
        setSelected(opened);
        setDraft(draftsRef.current.get(target.id) || "");
        await markConversationReadQuietly(target.id);
        markMerchantConversationSeen(target.id, userId);
      }
    };
    const refreshFirstPage = async () => {
      const refreshed = await fetchMerchantConversations({
        page: 1,
        pageSize,
      });
      if (!cancelled) {
        setPage(1);
        setConversations(refreshed.conversations || []);
        setTotalCount(refreshed.totalCount || 0);
      }
    };
    const listRequestId = ++listRequestRef.current;
    setLoading(true);
    fetchMerchantConversations({ page, pageSize })
      .then(async ({ conversations: items = [], totalCount: total = 0 }) => {
        if (cancelled || listRequestId !== listRequestRef.current) return;
        setConversations(items);
        setTotalCount(total);
        const storeParam = searchParams.get("storeId");
        const usernameParam = searchParams.get("username");
        const hasRequest = Boolean(storeParam || usernameParam);
        const requestKey = `${userId || ""}|${storeParam || ""}|${usernameParam || ""}`;
        const isNewRequest =
          hasRequest && handledRequestRef.current !== requestKey;
        const requestedStoreId = isNewRequest ? Number(storeParam) : 0;
        const requestedUsername = isNewRequest ? usernameParam : null;
        const requested = items.find(
          (item) => String(item.store.id) === String(requestedStoreId),
        );
        const requestedByUsername =
          requestedUsername &&
          items.find((item) => item.buyer?.username === requestedUsername);

        if (requested || requestedByUsername) {
          const target = requested || requestedByUsername;
          if (!target) return;
          await openConversation(target);
          handledRequestRef.current = requestKey;
        } else if (requestedStoreId > 0 || requestedUsername) {
          setOpening(true);
          const requestId = ++selectionRequestRef.current;
          const created = await (requestedStoreId > 0
            ? createMerchantConversation(requestedStoreId)
            : createMerchantConversationForUser(requestedUsername!));
          // Only a created conversation consumes the deep link, so a failed
          // create is retried with the same link.
          handledRequestRef.current = requestKey;
          if (cancelled || requestId !== selectionRequestRef.current) return;
          selectedIdRef.current = created.id;
          autoSelectOnPageLoadRef.current = false;
          setSelected(created);
          await markConversationReadQuietly(created.id);
          markMerchantConversationSeen(created.id, userId);
          await refreshFirstPage();
        } else if (
          items[0] &&
          page === 1 &&
          !hasRequest &&
          autoSelectOnPageLoadRef.current
        ) {
          await openConversation(items[0]);
        }
      })
      .catch((loadError) => {
        if (!cancelled)
          setError(
            loadError?.response?.data?.error?.message ||
              i18n.t(
                "merchant.useMessageConversationLoader.couldNotLoadMessages",
              ),
          );
      })
      .finally(() => {
        if (!cancelled && listRequestId === listRequestRef.current) {
          setLoading(false);
          setHasLoaded(true);
          setOpening(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [
    searchParams,
    userId,
    page,
    pageSize,
    listRefresh,
    requestRetry,
    setLoading,
    setHasLoaded,
    setOpening,
    setError,
    setConversations,
    setTotalCount,
    setSelected,
    setDraft,
    setPage,
    selectedIdRef,
    selectionRequestRef,
    autoSelectOnPageLoadRef,
    listRequestRef,
    handledRequestRef,
    draftsRef,
  ]);
}
