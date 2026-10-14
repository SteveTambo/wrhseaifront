// @ts-nocheck
import React, { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import CloseIcon from "@mui/icons-material/Close";
import SendIcon from "@mui/icons-material/Send";
import QrCodeScannerIcon from "@mui/icons-material/QrCodeScanner";
import SupportAgentOutlinedIcon from "@mui/icons-material/SupportAgentOutlined";
import TicketScanner from "../TicketScanner/TicketScanner";
import { formatUsdc } from "../../lib/money";

const SUPPORT_BUBBLE = { USER: "buyer", ADMIN: "assistant", SYSTEM: "system" };

export default function AssistantPanel({
  support,
  inSupport,
  confirmingEnd,
  handleEndChat,
  isSending,
  composingSupport,
  setComposingSupport,
  setError,
  setOpen,
  error,
  messages,
  messageEndRef,
  supportAvailable,
  merchantMode,
  scanSupported,
  setScannerOpen,
  draft,
  setDraft,
  handleKeyDown,
  placeholder,
  handleSend,
  scannerOpen,
  handleScanned,
}) {
  const inputRef = useRef(null);
  // Phones would pop the keyboard over the conversation on open.
  useEffect(() => {
    if (window.matchMedia?.("(pointer: fine)").matches)
      inputRef.current?.focus();
  }, []);
  // iOS Safari zooms into a focused field even at 16px on some builds. Cap the
  // scale only while the chat is open so pinch zoom stays available elsewhere.
  useEffect(() => {
    const meta = document.querySelector('meta[name="viewport"]');
    if (!meta) return undefined;
    const original = meta.getAttribute("content");
    if (!original || /maximum-scale/.test(original)) return undefined;
    meta.setAttribute("content", `${original}, maximum-scale=1`);
    return () => meta.setAttribute("content", original);
  }, []);
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape" && !scannerOpen) {
        event.preventDefault();
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [scannerOpen, setOpen]);

  return (
    <div
      className="assistantPanel"
      role="dialog"
      aria-modal="false"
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

      {/* A live region, so a screen reader announces each new reply (and a
          support agent's message) without the user hunting for it. */}
      <div
        className="assistantMessages"
        role="log"
        aria-live="polite"
        aria-label="Conversation"
      >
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
                Tell us what you need help with and a support agent will pick it
                up here. The chat is deleted as soon as it ends.
              </div>
            )}
          </>
        )}
        {isSending && <div className="assistantBubble assistant typing">…</div>}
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
        {/* Merchants only, where QR decoding is supported. */}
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
          ref={inputRef}
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={isSending}
          aria-label={inSupport ? "Your message" : "Your question"}
          // Mirrors the server limits (assistantAskSchema, supportMessageSchema).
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
  );
}
