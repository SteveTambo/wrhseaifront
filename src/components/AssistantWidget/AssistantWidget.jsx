import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import ChatBubbleOutlineOutlinedIcon from "@mui/icons-material/ChatBubbleOutlineOutlined";
import CloseIcon from "@mui/icons-material/Close";
import SendIcon from "@mui/icons-material/Send";
import { askAssistant } from "../../api/assistantApi";
import useBackButton from "../../hooks/useBackButton";
import "./assistantWidget.scss";
import { formatUsdc } from "../../lib/money";

const GREETING = {
  id: "greeting",
  role: "assistant",
  text: "Hey! I'm the WRHSE assistant. Ask me about payments, wallets, shipping, or returns.",
};

// A self-contained storefront FAQ widget — every question is sent
// stateless to wrhseapi, which matches it against the
// AssistantKnowledgeEntry knowledge base and returns a single answer
// (see wrhseapi's lib/knowledgeMatch.js). No LLM, no persisted thread,
// no multi-turn context — same pattern already used by ivanaservertenant's
// dashboard merchant-assistant and cradleaiback's botReplies.js, just
// aimed at buyers browsing the storefront instead of merchants managing a
// dashboard. Mounted once in App.jsx's Layout, so it's on every page.
const AssistantWidget = () => {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([GREETING]);
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState(null);
  const messageEndRef = useRef(null);

  useEffect(() => {
    if (open) messageEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);

  // The panel covers most of a phone screen, so Android's back gesture has
  // to close it rather than navigate the page underneath it away.
  useBackButton(open, useCallback(() => setOpen(false), []));

  const handleSend = async (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || isSending) return;

    const question = { id: crypto.randomUUID(), role: "buyer", text };
    setMessages((prev) => [...prev, question]);
    setDraft("");
    setError(null);
    setIsSending(true);

    try {
      const { reply, products } = await askAssistant(text);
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

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      handleSend(e);
    }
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
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask a question…"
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
