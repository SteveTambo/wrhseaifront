import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import ChatBubbleOutlineOutlinedIcon from "@mui/icons-material/ChatBubbleOutlineOutlined";
import CloseIcon from "@mui/icons-material/Close";
import SendIcon from "@mui/icons-material/Send";
import QrCodeScannerIcon from "@mui/icons-material/QrCodeScanner";
import { askAssistant, askMerchantAssistant } from "../../api/assistantApi";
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

// A self-contained chat widget — every question is sent stateless to
// wrhseapi, no persisted thread, no multi-turn context. Mounted once in
// App.jsx's Layout, so it's on every page for every visitor — buyer or
// merchant alike.
//
// Two backends behind one UI: a browsing buyer's questions go to the
// public FAQ/product-search endpoint (see wrhseapi's
// lib/knowledgeMatch.js / lib/productSearch.js). Once a signed-in
// account is confirmed to be a merchant with a registered tenant (the
// same check StoreSetupLayout does), questions instead go to the
// tenant-scoped merchant endpoint (lib/merchantAssistant.js), which adds
// ticket/order lookups and store count/revenue questions on top of the
// same FAQ base — plus a Scan button that only appears in that mode.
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
      prev.length === 1 && prev[0].id === "greeting" ? [MERCHANT_GREETING] : prev,
    );
  }, [merchantMode]);

  useEffect(() => {
    if (open) messageEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);

  // The panel covers most of a phone screen, so Android's back gesture has
  // to close it rather than navigate the page underneath it away.
  useBackButton(open, useCallback(() => setOpen(false), []));

  // Shared by the typed-and-submitted path and the Scan button below, so
  // a scanned code answers through the exact same pipeline as a typed
  // question rather than a second copy that could drift.
  const sendText = async (raw) => {
    const text = raw.trim();
    if (!text || isSending) return;

    const question = { id: crypto.randomUUID(), role: "buyer", text };
    setMessages((prev) => [...prev, question]);
    setDraft("");
    setError(null);
    setIsSending(true);

    try {
      const { reply, products } = merchantMode
        ? await askMerchantAssistant(text)
        : await askAssistant(text);
      setMessages((prev) => [
        ...prev,
        { id: crypto.randomUUID(), role: "assistant", text: reply, products },
      ]);
    } catch (err) {
      setError(
        err?.response?.data?.message || "Couldn't reach the assistant. Try again shortly.",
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

  return (
    <div className="assistantWidget">
      {open && (
        <div className="assistantPanel" role="dialog" aria-label="WRHSE assistant">
          <div className="assistantHeader">
            <span>WRHSE Assistant</span>
            <button
              type="button"
              className="assistantClose"
              onClick={() => setOpen(false)}
              aria-label="Close assistant"
            >
              <CloseIcon fontSize="small" />
            </button>
          </div>

          <div className="assistantMessages">
            {messages.map((m) => (
              <div className={`assistantBubble ${m.role}`} key={m.id}>
                {m.text}
                {m.products?.length > 0 && (
                  <ul className="assistantProductLinks">
                    {m.products.map((p) => (
                      <li key={p.id}>
                        <Link to={`/product/${p.id}`} onClick={() => setOpen(false)}>
                          {p.title || "Untitled product"}
                          {p.price != null && ` — $${formatUsdc(p.price)}`}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
            {isSending && <div className="assistantBubble assistant typing">…</div>}
            {error && <div className="assistantBubble error">{error}</div>}
            <div ref={messageEndRef} />
          </div>

          <form className="assistantInputRow" onSubmit={handleSend}>
            {/* Merchant-only, and only where the platform can actually
                decode a QR — same gating as TicketsList.jsx's own Scan
                button. */}
            {merchantMode && scanSupported && (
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
              placeholder={merchantMode ? "Ask about your store…" : "Ask a question…"}
              disabled={isSending}
              aria-label="Your question"
              // Matches assistantAskSchema's server-side cap (the real
              // enforcement) — without this, a buyer typing past 500
              // characters only found out via a failed submit instead of
              // simply not being able to type further.
              maxLength={500}
            />
            <button type="submit" disabled={isSending || !draft.trim()} aria-label="Send">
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
        aria-label={open ? "Close assistant" : "Open assistant"}
      >
        {open ? <CloseIcon /> : <ChatBubbleOutlineOutlinedIcon />}
      </button>
    </div>
  );
};

export default AssistantWidget;
