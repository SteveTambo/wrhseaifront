// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React, {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useSelector } from "react-redux";
import ChatBubbleOutlineOutlinedIcon from "@mui/icons-material/ChatBubbleOutlineOutlined";
import CloseIcon from "@mui/icons-material/Close";
import {
  answerTodayMerchantMetric,
  askAssistant,
  askMerchantAssistant,
} from "../../api/assistantApi";
import {
  endSupportChat,
  fetchSupportAvailability,
  fetchSupportMessages,
  newSupportToken,
  sendSupportMessage,
  startSupportChat,
} from "../../api/supportApi";
import { fetchMySavedTenantApiKey } from "../../api/storeApi";
import { selectIsAuthenticated } from "../../redux/authSlice";
import useBackButton from "../../hooks/useBackButton";
import { isScanSupported } from "../TicketScanner/TicketScanner";
// The launcher is on every page; the panel loads the first time it opens.
const AssistantPanel = lazy(() => import("./AssistantPanel"));
import "./assistantWidget.scss";
import { sessionStore } from "../../lib/safeStorage";

const GREETING = {
  id: "greeting",
  role: "assistant",
  text: "Hey! I'm the WRHSE assistant. Ask me about payments, wallets, shipping, or returns.",
};

const MERCHANT_GREETING = {
  id: "greeting",
  role: "assistant",
  text:
    "Hey! Scan or paste a ticket or order code and I'll check its status, or ask things like " +
    '"how many orders today" or "how many tickets sold for <event>". I can also answer the usual ' +
    "payments/wallets/shipping/returns questions.",
};

// Keep visible chats responsive without requiring a page reload. Background
// tabs poll less often; returning to the tab triggers an immediate check.
const SUPPORT_POLL_OPEN_MS = 2000;
const SUPPORT_POLL_CLOSED_MS = 5000;
const SUPPORT_POLL_HIDDEN_MS = 30000;
const AVAILABILITY_POLL_MS = 3000;

// Visitor messages use the question style, support replies the answer style.

// Lets a reload resume the open chat. sessionStorage because chats are
// meant to be short-lived.
const SUPPORT_SESSION_KEY = "wrhse.supportChat";

function readSupportSession() {
  try {
    const saved = JSON.parse(sessionStore.get(SUPPORT_SESSION_KEY, "null"));
    return saved?.chatId && saved?.token ? saved : null;
  } catch {
    return null;
  }
}

function writeSupportSession(session) {
  if (session) sessionStore.set(SUPPORT_SESSION_KEY, JSON.stringify(session));
  else sessionStore.remove(SUPPORT_SESSION_KEY);
}

function mergeMessages(prev, incoming) {
  const seen = new Set(prev.map((m) => m.id));
  const added = incoming.filter((m) => !seen.has(m.id));
  return added.length ? [...prev, ...added].sort((a, b) => a.id - b.id) : prev;
}

// Chat widget on every page. Buyers get the public FAQ and product search;
// confirmed merchants get the tenant-scoped assistant (ticket/order
// lookups, store stats) and a Scan button. Both answer one question at a
// time. When an admin is online, "Talk to a person" switches to a live
// chat, which is deleted when either side ends it.
const AssistantWidget = () => {
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const [merchantMode, setMerchantMode] = useState(false);

  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([GREETING]);
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  // Can't change mid-session; decides whether Scan is offered.
  const [scanSupported] = useState(isScanSupported);
  const messageEndRef = useRef(null);

  // The live chat, when there is one: { chatId, token, status, messages }.
  const [support, setSupport] = useState(() => {
    const saved = readSupportSession();
    return saved ? { ...saved, status: "WAITING", messages: [] } : null;
  });
  // "Talk to a person" was tapped, but the first message isn't sent yet.
  const [composingSupport, setComposingSupport] = useState(false);
  const [supportAvailable, setSupportAvailable] = useState(false);
  const [confirmingEnd, setConfirmingEnd] = useState(false);
  const [hasUnread, setHasUnread] = useState(false);
  const lastSupportIdRef = useRef(0);
  const openRef = useRef(open);

  const inSupport = Boolean(support) || composingSupport;

  // Non-merchants get an error here and simply stay in buyer mode.
  useEffect(() => {
    if (!isAuthenticated) {
      setMerchantMode(false);
      return undefined;
    }
    let cancelled = false;
    fetchMySavedTenantApiKey()
      .then(({ hasKey }) => {
        if (!cancelled) setMerchantMode(!!hasKey);
      })
      .catch(() => {
        if (!cancelled) setMerchantMode(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  // Switch to the merchant greeting only if nothing has been sent yet.
  useEffect(() => {
    if (!merchantMode) return;
    setMessages((prev) =>
      prev.length === 1 && prev[0].id === "greeting"
        ? [MERCHANT_GREETING]
        : prev,
    );
  }, [merchantMode]);

  useEffect(() => {
    openRef.current = open;
    if (open) setHasUnread(false);
  }, [open]);

  useEffect(() => {
    if (open) messageEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, support?.messages, composingSupport, open]);

  // Android back closes the panel instead of navigating the page.
  useBackButton(
    open,
    useCallback(() => setOpen(false), []),
  );

  const applySupportMessages = useCallback((incoming) => {
    if (!incoming?.length) return;
    lastSupportIdRef.current = Math.max(
      lastSupportIdRef.current,
      ...incoming.map((m) => m.id),
    );
    setSupport((prev) =>
      prev
        ? { ...prev, messages: mergeMessages(prev.messages, incoming) }
        : prev,
    );
  }, []);

  // Back to the assistant, with a note in its conversation saying why.
  const endSupportLocally = useCallback((notice) => {
    writeSupportSession(null);
    lastSupportIdRef.current = 0;
    setSupport(null);
    setComposingSupport(false);
    setConfirmingEnd(false);
    if (notice) {
      setMessages((prev) => [
        ...prev,
        { id: crypto.randomUUID(), role: "assistant", text: notice },
      ]);
    }
  }, []);

  // Offer "Talk to a person" only while an admin is online to answer.
  // Each check is scheduled after the previous one settles, so a slow
  // response (a waking server retries for up to 90s) can't pile checks up,
  // and nothing runs in a background tab; returning to it checks at once.
  useEffect(() => {
    if (!open || support) return undefined;
    let cancelled = false;
    let inFlight = false;
    let timer;
    const check = async () => {
      if (inFlight || document.hidden) return;
      clearTimeout(timer);
      inFlight = true;
      let available = false;
      try {
        available = await fetchSupportAvailability();
      } catch {
        // Unreachable or refused: treat as nobody available.
      }
      inFlight = false;
      if (cancelled) return;
      setSupportAvailable(available);
      if (!document.hidden) timer = setTimeout(check, AVAILABILITY_POLL_MS);
    };
    check();
    const onVisible = () => {
      if (!document.hidden) check();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [open, support]);

  // Poll the open chat, restarting when the panel opens or closes so it
  // fetches immediately.
  const supportChatId = support?.chatId;
  const supportToken = support?.token;
  useEffect(() => {
    if (!supportChatId) return undefined;
    let cancelled = false;
    let inFlight = false;
    let refreshAfterFlight = false;
    let timer;

    const tick = async () => {
      if (inFlight) {
        refreshAfterFlight = true;
        return;
      }
      clearTimeout(timer);
      inFlight = true;
      try {
        const { chat, messages: incoming } = await fetchSupportMessages(
          supportChatId,
          supportToken,
          lastSupportIdRef.current,
        );
        if (cancelled) return;
        setSupport((prev) => (prev ? { ...prev, status: chat.status } : prev));
        if (!openRef.current && incoming.some((m) => m.sender !== "USER")) {
          setHasUnread(true);
        }
        applySupportMessages(incoming);
      } catch (err) {
        if (cancelled) return;
        if (err?.response?.status === 404) {
          endSupportLocally("Support closed this chat, and it's been deleted.");
          return;
        }
        // Anything else is transient; keep polling.
      }
      inFlight = false;
      if (cancelled) return;
      if (refreshAfterFlight) {
        refreshAfterFlight = false;
        tick();
        return;
      }
      const delay = document.hidden
        ? SUPPORT_POLL_HIDDEN_MS
        : openRef.current
          ? SUPPORT_POLL_OPEN_MS
          : SUPPORT_POLL_CLOSED_MS;
      timer = setTimeout(tick, delay);
    };

    tick();
    const onVisible = () => {
      if (!document.hidden) tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [
    supportChatId,
    supportToken,
    open,
    applySupportMessages,
    endSupportLocally,
  ]);

  // Idempotency key for a send that may need retrying, so a lost response
  // doesn't create a second chat or duplicate message. Reused only for the
  // same text and kind of send.
  const pendingSupportSendRef = useRef(null); // { mode, text, key }

  const sendSupportText = async (text) => {
    const mode = support ? "message" : "start";
    const pending = pendingSupportSendRef.current;
    if (pending?.mode !== mode || pending?.text !== text) {
      pendingSupportSendRef.current = {
        mode,
        text,
        key: mode === "start" ? newSupportToken() : crypto.randomUUID(),
      };
    }
    const { key } = pendingSupportSendRef.current;

    setDraft("");
    setError(null);
    setIsSending(true);
    try {
      if (!support) {
        const {
          chat,
          token,
          messages: initial,
        } = await startSupportChat(text, key);
        writeSupportSession({ chatId: chat.id, token });
        lastSupportIdRef.current = 0;
        setSupport({
          chatId: chat.id,
          token,
          status: chat.status,
          messages: [],
        });
        applySupportMessages(initial);
        setComposingSupport(false);
      } else {
        applySupportMessages([
          await sendSupportMessage(support.chatId, support.token, text, key),
        ]);
      }
      pendingSupportSendRef.current = null;
    } catch (err) {
      if (support && err?.response?.status === 404) {
        pendingSupportSendRef.current = null;
        endSupportLocally("This chat has ended, and it's been deleted.");
        return;
      }
      // Put their words back rather than make them type it all again.
      setDraft(text);
      setError(
        err?.response?.data?.message ||
          "Couldn't reach support. Try again shortly.",
      );
    } finally {
      setIsSending(false);
    }
  };

  // Confirm first: ending deletes the chat for both sides.
  const handleEndChat = async () => {
    if (!support) return;
    if (!confirmingEnd) {
      setConfirmingEnd(true);
      return;
    }
    setIsSending(true);
    setError(null);
    try {
      await endSupportChat(support.chatId, support.token);
      endSupportLocally("Chat ended. The conversation has been deleted.");
    } catch (err) {
      if (err?.response?.status === 404) {
        endSupportLocally("Chat ended. The conversation has been deleted.");
      } else {
        setConfirmingEnd(false);
        setError("Couldn't end the chat. Try again.");
      }
    } finally {
      setIsSending(false);
    }
  };

  // Used by typed questions and the Scan button.
  const sendText = async (raw) => {
    const text = raw.trim();
    if (!text || isSending) return;
    if (inSupport) {
      sendSupportText(text);
      return;
    }

    const question = { id: crypto.randomUUID(), role: "buyer", text };
    const context = messages
      .filter((item) => item.role === "buyer")
      .slice(-6)
      .map((item) => ({ role: "user", content: item.text }));
    setMessages((prev) => [...prev, question]);
    setDraft("");
    setError(null);
    setIsSending(true);

    try {
      const metricAnswer = merchantMode
        ? await answerTodayMerchantMetric(text)
        : null;
      const { reply, products } =
        metricAnswer ||
        (merchantMode
          ? await askMerchantAssistant(text, context)
          : await askAssistant(text, context));
      setMessages((prev) => [
        ...prev,
        { id: crypto.randomUUID(), role: "assistant", text: reply, products },
      ]);
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          "Couldn't reach the assistant. Try again shortly.",
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleSend = (e) => {
    e.preventDefault();
    sendText(draft);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      handleSend(e);
    }
  };

  // The scanner returns the verify URL. Ask about it straight away so a
  // scan is one tap.
  const handleScanned = (value) => {
    setScannerOpen(false);
    const match = value.trim().match(/\/verify\/([^/?#\s]+)/);
    const code = match ? match[1] : value.trim();
    if (!code) return;
    sendText(`Has ticket ${code} been used?`);
  };

  const placeholder = support
    ? "Message support…"
    : composingSupport
      ? "Describe what you need help with…"
      : merchantMode
        ? "Ask about your store…"
        : "Ask a question…";

  return (
    <div className="assistantWidget">
      {open && (
        <Suspense fallback={null}>
          <AssistantPanel
            support={support}
            inSupport={inSupport}
            confirmingEnd={confirmingEnd}
            handleEndChat={handleEndChat}
            isSending={isSending}
            composingSupport={composingSupport}
            setComposingSupport={setComposingSupport}
            setError={setError}
            setOpen={setOpen}
            error={error}
            messages={messages}
            messageEndRef={messageEndRef}
            supportAvailable={supportAvailable}
            merchantMode={merchantMode}
            scanSupported={scanSupported}
            setScannerOpen={setScannerOpen}
            draft={draft}
            setDraft={setDraft}
            handleKeyDown={handleKeyDown}
            placeholder={placeholder}
            handleSend={handleSend}
            scannerOpen={scannerOpen}
            handleScanned={handleScanned}
          />
        </Suspense>
      )}

      <button
        type="button"
        className="assistantLauncher"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={
          open
            ? "Close assistant"
            : hasUnread
              ? "Open assistant — new message from support"
              : "Open assistant"
        }
      >
        {open ? <CloseIcon /> : <ChatBubbleOutlineOutlinedIcon />}
        {hasUnread && !open && (
          <span className="assistantUnread" aria-hidden="true" />
        )}
      </button>
    </div>
  );
};

export default AssistantWidget;
