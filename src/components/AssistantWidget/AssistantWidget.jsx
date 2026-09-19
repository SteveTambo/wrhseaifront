import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import ChatBubbleOutlineOutlinedIcon from "@mui/icons-material/ChatBubbleOutlineOutlined";
import CloseIcon from "@mui/icons-material/Close";
import SendIcon from "@mui/icons-material/Send";
import QrCodeScannerIcon from "@mui/icons-material/QrCodeScanner";
import SupportAgentOutlinedIcon from "@mui/icons-material/SupportAgentOutlined";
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
import TicketScanner, { isScanSupported } from "../TicketScanner/TicketScanner";
import "./assistantWidget.scss";
import { formatUsdc } from "../../lib/money";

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

// ─── Live support ─────────────────────────────────────────────────────────
// Polled rather than pushed (see wrhseapi's support.controller.js): quickly
// while the panel is open, slowly while it's closed so a reply can still
// light up the launcher, and barely at all in a background tab.
const SUPPORT_POLL_OPEN_MS = 4000;
const SUPPORT_POLL_CLOSED_MS = 15000;
const SUPPORT_POLL_HIDDEN_MS = 30000;
const AVAILABILITY_POLL_MS = 30000;

// Which bubble style each sender gets — the visitor's own messages look
// like their questions to the bot, support's replies like its answers.
const SUPPORT_BUBBLE = { USER: "buyer", ADMIN: "assistant", SYSTEM: "system" };

// The open chat's id and token, so a reload (or a new page on the
// Android build) picks it back up. sessionStorage, not localStorage: the
// chat is meant to be disposable, and this is the key to it.
const SUPPORT_SESSION_KEY = "wrhse.supportChat";

function readSupportSession() {
  try {
    const saved = JSON.parse(
      sessionStorage.getItem(SUPPORT_SESSION_KEY) || "null",
    );
    return saved?.chatId && saved?.token ? saved : null;
  } catch {
    return null;
  }
}

function writeSupportSession(session) {
  try {
    if (session)
      sessionStorage.setItem(SUPPORT_SESSION_KEY, JSON.stringify(session));
    else sessionStorage.removeItem(SUPPORT_SESSION_KEY);
  } catch {
    // Private mode or blocked storage: the chat still works, it just won't
    // survive a reload.
  }
}

function mergeMessages(prev, incoming) {
  const seen = new Set(prev.map((m) => m.id));
  const added = incoming.filter((m) => !seen.has(m.id));
  return added.length ? [...prev, ...added].sort((a, b) => a.id - b.id) : prev;
}

// A self-contained chat widget, mounted once in App.jsx's Layout, so it's
// on every page for every visitor — buyer or merchant alike.
//
// Two backends behind one UI: a browsing buyer's questions go to the
// public FAQ/product-search endpoint (see wrhseapi's
// lib/knowledgeMatch.js / lib/productSearch.js). Once a signed-in
// account is confirmed to be a merchant with a registered tenant (the
// same check StoreSetupLayout does), questions instead go to the
// tenant-scoped merchant endpoint (lib/merchantAssistant.js), which adds
// ticket/order lookups and store count/revenue questions on top of the
// same FAQ base — plus a Scan button that only appears in that mode.
//
// Both are stateless, one question at a time. Live support is the
// exception: while an admin is online, "Talk to a person" turns the panel
// into a chat with them. That chat is disposable — ending it from either
// side deletes it.
//
// Future: the plan is to answer the questions the matcher misses with an
// LLM grounded by retrieval (RAG) — see the roadmap in wrhseapi's
// controllers/assistant.controller.js. That happens server-side, behind
// the same { reply, products } response, so this widget shouldn't need to
// change for it. Follow-up questions would need the last few turns sent
// with each request, and streaming the reply would be an addition here.
// Neither exists yet.
const AssistantWidget = () => {
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const [merchantMode, setMerchantMode] = useState(false);

  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([GREETING]);
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  // Resolved once, not per render — gates whether the Scan button can
  // ever appear, same idiom as TicketsList.jsx.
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

  // Silent, best-effort: a buyer account (or a logged-out visitor) 403s/
  // errors here and just stays in buyer mode — this is never surfaced as
  // an assistant error, since not being a merchant isn't a failure.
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

  // Swaps in the merchant-aware greeting once merchant mode resolves —
  // but only while the conversation is still untouched (just the default
  // greeting), so this can never clobber messages already sent.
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

  // The panel covers most of a phone screen, so Android's back gesture has
  // to close it rather than navigate the page underneath it away.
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
  useEffect(() => {
    if (!open || support) return undefined;
    let cancelled = false;
    const check = () =>
      fetchSupportAvailability()
        .then((available) => {
          if (!cancelled) setSupportAvailable(available);
        })
        .catch(() => {
          if (!cancelled) setSupportAvailable(false);
        });
    check();
    const intervalId = setInterval(check, AVAILABILITY_POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(intervalId);
    };
  }, [open, support]);

  // Polls the open chat. Restarts when the panel opens or closes, so
  // opening it fetches straight away rather than after a slow tick.
  const supportChatId = support?.chatId;
  const supportToken = support?.token;
  useEffect(() => {
    if (!supportChatId) return undefined;
    let cancelled = false;
    let timer;

    const tick = async () => {
      try {
        const hadHistory = lastSupportIdRef.current > 0;
        const { chat, messages: incoming } = await fetchSupportMessages(
          supportChatId,
          supportToken,
          lastSupportIdRef.current,
        );
        if (cancelled) return;
        setSupport((prev) => (prev ? { ...prev, status: chat.status } : prev));
        if (
          hadHistory &&
          !openRef.current &&
          incoming.some((m) => m.sender !== "USER")
        ) {
          setHasUnread(true);
        }
        applySupportMessages(incoming);
      } catch (err) {
        if (cancelled) return;
        if (err?.response?.status === 404) {
          endSupportLocally("Support closed this chat, and it's been deleted.");
          return;
        }
        // Anything else is transient — keep polling.
      }
      if (cancelled) return;
      const delay = document.hidden
        ? SUPPORT_POLL_HIDDEN_MS
        : openRef.current
          ? SUPPORT_POLL_OPEN_MS
          : SUPPORT_POLL_CLOSED_MS;
      timer = setTimeout(tick, delay);
    };

    tick();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    supportChatId,
    supportToken,
    open,
    applySupportMessages,
    endSupportLocally,
  ]);

  // The key for a start or message that may need resending. One whose
  // response never arrived may still have landed; resent with the same
  // key, the server recognises it instead of opening a second chat or
  // posting the message twice. Reused only for the same text and the same
  // kind of send — an edited message is a new one.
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

  // Two taps: ending deletes the whole conversation for both sides, and
  // there's no getting it back.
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

  // Shared by the typed-and-submitted path and the Scan button below, so
  // a scanned code answers through the exact same pipeline as a typed
  // question rather than a second copy that could drift.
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

  // The scanner hands back whatever the QR encoded — a ticket's full
  // verify URL — same as TicketScanner's other consumer, TicketsList.jsx.
  // Composed into a real question and sent immediately: the whole point
  // of scanning from the assistant is a one-tap answer, not a second tap
  // to actually send it.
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
        <div
          className="assistantPanel"
          role="dialog"
          aria-label={inSupport ? "WRHSE support chat" : "WRHSE assistant"}
        >
          <div className="assistantHeader">
            <span>{inSupport ? "WRHSE Support" : "WRHSE Assistant"}</span>
            <div className="assistantHeaderActions">
              {support && (
                <button
                  type="button"
                  className={`assistantEndBtn${confirmingEnd ? " confirming" : ""}`}
                  onClick={handleEndChat}
                  disabled={isSending}
                >
                  {confirmingEnd ? "End & delete?" : "End chat"}
                </button>
              )}
              {composingSupport && !support && (
                <button
                  type="button"
                  className="assistantEndBtn"
                  onClick={() => {
                    setComposingSupport(false);
                    setError(null);
                  }}
                >
                  Back
                </button>
              )}
              <button
                type="button"
                className="assistantClose"
                onClick={() => setOpen(false)}
                aria-label="Close assistant"
              >
                <CloseIcon fontSize="small" />
              </button>
            </div>
          </div>

          {support && (
            <div className="assistantSupportStatus" role="status">
              {support.status === "ACTIVE"
                ? "You're chatting with WRHSE support."
                : "Waiting for a support agent — you can keep browsing."}
            </div>
          )}

          <div className="assistantMessages">
            {support ? (
              support.messages.map((m) => (
                <div
                  className={`assistantBubble ${SUPPORT_BUBBLE[m.sender] || "assistant"}`}
                  key={m.id}
                >
                  {m.body}
                </div>
              ))
            ) : (
              <>
                {messages.map((m) => (
                  <div className={`assistantBubble ${m.role}`} key={m.id}>
                    {m.text}
                    {m.products?.length > 0 && (
                      <ul className="assistantProductLinks">
                        {m.products.map((p) => (
                          <li key={p.id}>
                            <Link
                              to={`/product/${p.id}`}
                              onClick={() => setOpen(false)}
                            >
                              {p.title || "Untitled product"}
                              {p.price != null && ` — $${formatUsdc(p.price)}`}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
                {composingSupport && (
                  <div className="assistantBubble assistant">
                    Tell us what you need help with and a support agent will
                    pick it up here. The chat is deleted as soon as it ends.
                  </div>
                )}
              </>
            )}
            {isSending && (
              <div className="assistantBubble assistant typing">…</div>
            )}
            {error && <div className="assistantBubble error">{error}</div>}
            <div ref={messageEndRef} />
          </div>

          {!inSupport && supportAvailable && (
            <button
              type="button"
              className="assistantSupportEntry"
              onClick={() => {
                setComposingSupport(true);
                setError(null);
              }}
            >
              <SupportAgentOutlinedIcon fontSize="small" /> Talk to a person
            </button>
          )}

          <form className="assistantInputRow" onSubmit={handleSend}>
            {/* Merchant-only, and only where the platform can actually
                decode a QR — same gating as TicketsList.jsx's own Scan
                button. */}
            {!inSupport && merchantMode && scanSupported && (
              <button
                type="button"
                className="assistantScanBtn"
                onClick={() => setScannerOpen(true)}
                disabled={isSending}
                aria-label="Scan a ticket"
              >
                <QrCodeScannerIcon fontSize="small" />
              </button>
            )}
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              disabled={isSending}
              aria-label={inSupport ? "Your message" : "Your question"}
              // Matches the server-side caps (the real enforcement):
              // assistantAskSchema for the bot, supportMessageSchema for a
              // person — without this, typing past the limit only showed
              // up as a failed submit.
              maxLength={inSupport ? 2000 : 500}
            />
            <button
              type="submit"
              disabled={isSending || !draft.trim()}
              aria-label="Send"
            >
              <SendIcon fontSize="small" />
            </button>
          </form>

          <TicketScanner
            open={scannerOpen}
            onDetected={handleScanned}
            onClose={() => setScannerOpen(false)}
          />
        </div>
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
