// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React from "react";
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
  return (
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
  );
}
