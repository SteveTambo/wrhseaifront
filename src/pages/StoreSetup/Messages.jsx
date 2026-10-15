// @ts-nocheck
import React, { useEffect, useRef, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { useSelector } from "react-redux";
import Button from "@mui/material/Button";
import ForumOutlinedIcon from "@mui/icons-material/ForumOutlined";
import ErrorOutlineOutlinedIcon from "@mui/icons-material/ErrorOutlineOutlined";
import PersonAddAltOutlinedIcon from "@mui/icons-material/PersonAddAltOutlined";
import {
  createMerchantConversation,
  createMerchantConversationForUser,
  fetchMerchantConversation,
  fetchMerchantConversations,
  markMerchantConversationRead,
} from "../../api/merchantMessageApi";
import { selectCurrentUser } from "../../redux/authSlice";
import { markMerchantConversationSeen } from "../../lib/merchantNotifications";
import ConfirmDialog from "../../components/ConfirmDialog/ConfirmDialog";
import { formatMessageTimestamp, MessagesSkeleton } from "./MessagePrimitives";
import MessageConversationList from "./MessageConversationList";
import MessageThread from "./MessageThread";
import ComposeBuyerDialog from "./ComposeBuyerDialog";
import useMessageActions from "./useMessageActions";
import "./Messages.scss";

function Messages() {
  const PAGE_SIZE = 10;
  const location = useLocation();
  // Merchants can start a conversation by username; buyers message a store
  // through /messages with a storeId.
  const isMerchantView = location.pathname.startsWith("/account/store");
  const [searchParams] = useSearchParams();
  const currentUser = useSelector(selectCurrentUser);
  const [conversations, setConversations] = useState([]);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [selected, setSelected] = useState(null);
  const [draft, setDraft] = useState("");
  const draftsRef = useRef(new Map());
  const pendingMessageIdsRef = useRef(new Map());
  const selectedIdRef = useRef(null);
  const selectionRequestRef = useRef(0);
  const listRequestRef = useRef(0);
  const autoSelectOnPageLoadRef = useRef(true);
  const [listRefresh, setListRefresh] = useState(0);
  const [requestRetry, setRequestRetry] = useState(0);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [sending, setSending] = useState(false);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeUsername, setComposeUsername] = useState("");
  const [composing, setComposing] = useState(false);
  const [composeError, setComposeError] = useState(null);
  const messagesEndRef = useRef(null);
  const composeUsernameRef = useRef(null);
  // The ?storeId= or ?username= request already acted on. The load effect
  // reruns on every page change, and acting on the request each time called
  // the create endpoint again and prepended the conversation a second time.
  const handledRequestRef = useRef(null);

  const {
    handleDeleteConversation,
    selectConversation,
    loadEarlierMessages,
    closeCompose,
    handleCompose,
    handleSubmit,
  } = useMessageActions({
    pendingDelete,
    deleting,
    conversations,
    selected,
    page,
    currentUser,
    setDeleting,
    setError,
    setConversations,
    setTotalCount,
    selectedIdRef,
    autoSelectOnPageLoadRef,
    selectionRequestRef,
    setSelected,
    setDraft,
    draftsRef,
    pendingMessageIdsRef,
    setPendingDelete,
    setPage,
    setListRefresh,
    setOpening,
    composeUsername,
    composing,
    setComposing,
    setComposeOpen,
    setComposeUsername,
    setComposeError,
    sending,
    draft,
    setSending,
  });

  useEffect(() => {
    if (composeOpen) composeUsernameRef.current?.focus();
  }, [composeOpen]);

  useEffect(() => {
    let cancelled = false;
    const listRequestId = ++listRequestRef.current;
    setLoading(true);
    fetchMerchantConversations({ page, pageSize: PAGE_SIZE })
      .then(async ({ conversations: items = [], totalCount: total = 0 }) => {
        if (cancelled || listRequestId !== listRequestRef.current) return;
        setConversations(items);
        setTotalCount(total);
        const storeParam = searchParams.get("storeId");
        const usernameParam = searchParams.get("username");
        const hasRequest = Boolean(storeParam || usernameParam);
        const requestKey = `${currentUser?.id || ""}|${storeParam || ""}|${usernameParam || ""}`;
        const isNewRequest =
          hasRequest && handledRequestRef.current !== requestKey;
        if (isNewRequest) {
          // Record before async create/open work: setting page or refreshing
          // the list can rerun this effect before the first request settles.
          handledRequestRef.current = requestKey;
        }
        const requestedStoreId = isNewRequest ? Number(storeParam) : 0;
        const requestedUsername = isNewRequest ? usernameParam : null;
        const requested = items.find(
          (item) => String(item.store.id) === String(requestedStoreId),
        );
        const requestedByUsername =
          requestedUsername &&
          items.find((item) => item.buyer?.username === requestedUsername);
        if (requested) {
          setOpening(true);
          const requestId = ++selectionRequestRef.current;
          const opened = await fetchMerchantConversation(requested.id);
          if (!cancelled && requestId === selectionRequestRef.current) {
            selectedIdRef.current = requested.id;
            autoSelectOnPageLoadRef.current = false;
            setSelected(opened);
            setDraft(draftsRef.current.get(requested.id) || "");
            await markMerchantConversationRead(requested.id);
            markMerchantConversationSeen(requested.id, currentUser?.id);
          }
        } else if (requestedUsername && requestedByUsername) {
          setOpening(true);
          const requestId = ++selectionRequestRef.current;
          const opened = await fetchMerchantConversation(
            requestedByUsername.id,
          );
          if (!cancelled && requestId === selectionRequestRef.current) {
            selectedIdRef.current = requestedByUsername.id;
            autoSelectOnPageLoadRef.current = false;
            setSelected(opened);
            setDraft(draftsRef.current.get(requestedByUsername.id) || "");
            await markMerchantConversationRead(requestedByUsername.id);
            markMerchantConversationSeen(
              requestedByUsername.id,
              currentUser?.id,
            );
          }
        } else if (requestedStoreId > 0) {
          setOpening(true);
          const requestId = ++selectionRequestRef.current;
          const created = await createMerchantConversation(requestedStoreId);
          if (cancelled || requestId !== selectionRequestRef.current) return;
          selectedIdRef.current = created.id;
          autoSelectOnPageLoadRef.current = false;
          setSelected(created);
          await markMerchantConversationRead(created.id);
          markMerchantConversationSeen(created.id, currentUser?.id);
          const refreshed = await fetchMerchantConversations({
            page: 1,
            pageSize: PAGE_SIZE,
          });
          if (!cancelled) {
            setPage(1);
            setConversations(refreshed.conversations || []);
            setTotalCount(refreshed.totalCount || 0);
          }
        } else if (requestedUsername) {
          setOpening(true);
          const requestId = ++selectionRequestRef.current;
          const created =
            await createMerchantConversationForUser(requestedUsername);
          if (cancelled || requestId !== selectionRequestRef.current) return;
          selectedIdRef.current = created.id;
          autoSelectOnPageLoadRef.current = false;
          setSelected(created);
          await markMerchantConversationRead(created.id);
          markMerchantConversationSeen(created.id, currentUser?.id);
          const refreshed = await fetchMerchantConversations({
            page: 1,
            pageSize: PAGE_SIZE,
          });
          if (!cancelled) {
            setPage(1);
            setConversations(refreshed.conversations || []);
            setTotalCount(refreshed.totalCount || 0);
          }
        } else if (
          items[0] &&
          page === 1 &&
          !hasRequest &&
          autoSelectOnPageLoadRef.current
        ) {
          setOpening(true);
          const requestId = ++selectionRequestRef.current;
          const opened = await fetchMerchantConversation(items[0].id);
          if (!cancelled && requestId === selectionRequestRef.current) {
            selectedIdRef.current = items[0].id;
            autoSelectOnPageLoadRef.current = false;
            setSelected(opened);
            setDraft(draftsRef.current.get(items[0].id) || "");
            await markMerchantConversationRead(items[0].id);
            markMerchantConversationSeen(items[0].id, currentUser?.id);
          }
        }
      })
      .catch((loadError) => {
        if (!cancelled)
          setError(
            loadError?.response?.data?.error?.message ||
              "Could not load messages.",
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
  }, [searchParams, currentUser?.id, page, listRefresh, requestRetry]);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const latestSelectedMessage = selected?.messages?.at(-1);

  useEffect(() => {
    if (!selected?.id) return undefined;
    let cancelled = false;
    const poll = async () => {
      if (document.visibilityState === "hidden" || cancelled) return;
      try {
        const incoming = await fetchMerchantConversation(selected.id, {
          after: latestSelectedMessage?.createdAt,
          afterId: latestSelectedMessage?.id,
        });
        if (cancelled || selectedIdRef.current !== selected.id) return;
        if (incoming.messages?.length) {
          setSelected((current) =>
            current?.id === selected.id
              ? {
                  ...current,
                  messages: [
                    ...current.messages,
                    ...incoming.messages.filter(
                      (message) =>
                        !current.messages.some(
                          (item) => item.id === message.id,
                        ),
                    ),
                  ],
                }
              : current,
          );
          await markMerchantConversationRead(selected.id);
          markMerchantConversationSeen(selected.id, currentUser?.id);
          setListRefresh((value) => value + 1);
        }
      } catch {
        // Keep the transcript usable and try again on the next interval.
      }
    };
    const timer = setInterval(poll, 8000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [
    selected?.id,
    latestSelectedMessage?.createdAt,
    latestSelectedMessage?.id,
    currentUser?.id,
  ]);

  useEffect(() => {
    if (typeof messagesEndRef.current?.scrollIntoView === "function") {
      messagesEndRef.current.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }
  }, [selected?.id, selected?.messages?.length, sending]);

  if (loading && !hasLoaded) return <MessagesSkeleton />;

  return (
    <section className="merchantMessages merchantMessages--inbox">
      <div className="merchantMessagesHeader">
        <div>
          <span className="merchantMessagesKicker">Merchant inbox</span>
          <h2>Messages</h2>
        </div>
        <div className="merchantMessagesHeaderActions">
          {isMerchantView && (
            <button
              type="button"
              className="merchantNewMessageBtn"
              onClick={() => setComposeOpen(true)}
              aria-label="Message a buyer"
              title="Message a buyer"
            >
              <PersonAddAltOutlinedIcon fontSize="inherit" /> New message
            </button>
          )}
          <ForumOutlinedIcon aria-hidden="true" />
        </div>
      </div>
      {error && (
        <div className="merchantMessagesError" role="alert">
          <ErrorOutlineOutlinedIcon />
          <span>{error}</span>
          {(searchParams.has("storeId") || searchParams.has("username")) && (
            <Button
              size="small"
              color="inherit"
              onClick={() => {
                setError(null);
                setRequestRetry((value) => value + 1);
              }}
            >
              Retry opening conversation
            </Button>
          )}
        </div>
      )}
      <div className="merchantMessagesLayout">
        <MessageConversationList
          conversations={conversations}
          selected={selected}
          currentUser={currentUser}
          selectConversation={selectConversation}
          setPendingDelete={setPendingDelete}
          totalPages={totalPages}
          page={page}
          setPage={setPage}
        />
        <MessageThread
          opening={opening}
          selected={selected}
          currentUser={currentUser}
          loadEarlierMessages={loadEarlierMessages}
          formatMessageTimestamp={formatMessageTimestamp}
          sending={sending}
          messagesEndRef={messagesEndRef}
          handleSubmit={handleSubmit}
          draft={draft}
          setDraft={setDraft}
          draftsRef={draftsRef}
        />
      </div>
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete this conversation?"
        message="This removes the conversation and its messages for both participants. This cannot be undone."
        confirmLabel="Delete conversation"
        busy={deleting}
        onConfirm={handleDeleteConversation}
        onClose={() => setPendingDelete(null)}
      />
      {isMerchantView && composeOpen && (
        <ComposeBuyerDialog
          open={composeOpen}
          composing={composing}
          onClose={closeCompose}
          onSubmit={handleCompose}
          usernameRef={composeUsernameRef}
          username={composeUsername}
          setUsername={setComposeUsername}
          error={composeError}
        />
      )}{" "}
    </section>
  );
}

export default Messages;
