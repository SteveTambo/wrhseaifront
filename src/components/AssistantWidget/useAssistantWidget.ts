import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type {
  Dispatch,
  FormEvent,
  KeyboardEvent,
  MutableRefObject,
  RefObject,
  SetStateAction,
} from "react";
import { useSelector } from "react-redux";
import { askAssistant, askMerchantAssistant } from "../../api/assistantApi";
import { fetchMySavedTenantApiKey } from "../../api/storeApi";
import {
  selectCurrentUser,
  selectIsAuthenticated,
} from "../../redux/authSlice";
import { useAccountScope } from "../../lib/accountQueryScope";
import { fetchShared } from "../../lib/sharedFetch";
import useBackButton from "../../hooks/useBackButton";
import { isScanSupported } from "../TicketScanner/TicketScanner";
import { useAssistantSupport } from "./useAssistantSupport";
import type { AssistantMessage } from "./assistantSupportSession";

interface AssistantProduct {
  id: string | number;
  title?: string;
  price?: string | number | null;
}

interface AssistantReply {
  reply: string;
  products?: AssistantProduct[];
}

function getErrorMessage(error: unknown, fallback: string) {
  const message = (error as { response?: { data?: { message?: string } } })
    ?.response?.data?.message;
  return message || fallback;
}

function getStatus(error: unknown) {
  return (error as { response?: { status?: number } })?.response?.status;
}

function getContext(messages: AssistantMessage[]) {
  return messages
    .filter((item) => item.role === "buyer" || item.role === "assistant")
    .slice(-6)
    .map((item) => ({
      role: item.role === "buyer" ? "user" : "assistant",
      content: String(item.text).slice(0, 500),
    }));
}

interface SendAssistantQuestionOptions {
  raw: string;
  isSending: boolean;
  inSupport: boolean;
  sendSupportText: (text: string) => Promise<void>;
  messages: AssistantMessage[];
  merchantMode: boolean;
  accountId: string;
  identityRef: MutableRefObject<string>;
  requestGenerationRef: MutableRefObject<number>;
  setMessages: Dispatch<SetStateAction<AssistantMessage[]>>;
  setDraft: Dispatch<SetStateAction<string>>;
  setError: Dispatch<SetStateAction<string | null>>;
  setIsSending: Dispatch<SetStateAction<boolean>>;
}

async function sendAssistantQuestion(options: SendAssistantQuestionOptions) {
  const text = options.raw.trim();
  if (!text || options.isSending) return;
  if (options.inSupport) {
    await options.sendSupportText(text);
    return;
  }
  const question: AssistantMessage = {
    id: crypto.randomUUID(),
    role: "buyer",
    text,
  };
  const generation = options.requestGenerationRef.current;
  const sendAccountId = options.accountId;
  const context = getContext(options.messages);
  options.setMessages((prev) => [...prev, question]);
  options.setDraft("");
  options.setError(null);
  options.setIsSending(true);
  try {
    let answer: AssistantReply;
    if (options.merchantMode) {
      try {
        answer = (await askMerchantAssistant(text, context)) as AssistantReply;
      } catch (requestError) {
        if (getStatus(requestError) !== 403) throw requestError;
        answer = (await askAssistant(text, context)) as AssistantReply;
      }
    } else {
      answer = (await askAssistant(text, context)) as AssistantReply;
    }
    if (
      generation !== options.requestGenerationRef.current ||
      sendAccountId !== options.identityRef.current
    )
      return;
    options.setMessages((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        role: "assistant",
        text: answer.reply,
        products: answer.products,
      },
    ]);
  } catch (requestError) {
    if (
      generation !== options.requestGenerationRef.current ||
      sendAccountId !== options.identityRef.current
    )
      return;
    options.setMessages((prev) =>
      prev.filter((item) => item.id !== question.id),
    );
    options.setDraft(text);
    options.setError(
      getErrorMessage(
        requestError,
        "Couldn't reach the assistant. Try again shortly.",
      ),
    );
  } finally {
    if (
      generation === options.requestGenerationRef.current &&
      sendAccountId === options.identityRef.current
    )
      options.setIsSending(false);
  }
}

function useMerchantMode(
  isAuthenticated: boolean,
  accountId: string,
  accountScope: ReturnType<typeof useAccountScope>,
) {
  const [merchantMode, setMerchantMode] = useState(false);
  const previousAccountRef = useRef(accountId);
  useLayoutEffect(() => {
    if (previousAccountRef.current === accountId) return;
    previousAccountRef.current = accountId;
    setMerchantMode(false);
  }, [accountId]);
  useEffect(() => {
    if (!isAuthenticated) {
      setMerchantMode(false);
      return undefined;
    }
    let cancelled = false;
    fetchShared(accountScope, "saved-tenant-key", () =>
      fetchMySavedTenantApiKey(),
    )
      .then(({ hasKey }) => {
        if (!cancelled) setMerchantMode(Boolean(hasKey));
      })
      .catch(() => {
        if (!cancelled) setMerchantMode(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, accountId, accountScope]);

  useEffect(() => {
    const refreshMerchantMode = () => {
      if (!isAuthenticated) {
        setMerchantMode(false);
        return;
      }
      fetchMySavedTenantApiKey()
        .then(({ hasKey }) => setMerchantMode(Boolean(hasKey)))
        .catch(() => setMerchantMode(false));
    };
    window.addEventListener(
      "wrhse:tenant-payment-config-changed",
      refreshMerchantMode,
    );
    return () =>
      window.removeEventListener(
        "wrhse:tenant-payment-config-changed",
        refreshMerchantMode,
      );
  }, [isAuthenticated]);
  return merchantMode;
}

function useAssistantUiEffects(
  open: boolean,
  messages: AssistantMessage[],
  supportMessages: unknown,
  composingSupport: boolean,
  messageEndRef: RefObject<HTMLDivElement>,
  setOpen: (open: boolean | ((previous: boolean) => boolean)) => void,
  openRef: MutableRefObject<boolean>,
  setHasUnread: (value: boolean) => void,
) {
  const launcherRef = useRef<HTMLButtonElement | null>(null);
  const wasOpenRef = useRef(false);
  useEffect(() => {
    openRef.current = open;
    if (open) {
      setHasUnread(false);
      wasOpenRef.current = true;
    } else if (wasOpenRef.current) {
      wasOpenRef.current = false;
      launcherRef.current?.focus();
    }
  }, [open, openRef, setHasUnread]);
  useEffect(() => {
    if (open) messageEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, supportMessages, composingSupport, open, messageEndRef]);
  useBackButton(
    open,
    useCallback(() => setOpen(false), [setOpen]),
  );
  return launcherRef;
}

export function useAssistantWidget() {
  const accountScope = useAccountScope();
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const currentUser = useSelector(selectCurrentUser);
  const accountId = currentUser?.id == null ? "guest" : String(currentUser.id);
  const identityRef = useRef(accountId);
  const requestGenerationRef = useRef(0);
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<AssistantMessage[]>([
    {
      id: "greeting",
      role: "assistant",
      text: "Hey! I'm the WRHSE assistant. Ask me about payments, wallets, shipping, or returns.",
    },
  ]);
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanSupported] = useState(isScanSupported);
  const messageEndRef = useRef<HTMLDivElement>(null);
  const openRef = useRef(open);
  const merchantMode = useMerchantMode(
    isAuthenticated,
    accountId,
    accountScope,
  );
  const addNotice = useCallback((notice: string) => {
    setMessages((prev) => [
      ...prev,
      { id: crypto.randomUUID(), role: "assistant", text: notice },
    ]);
  }, []);
  const support = useAssistantSupport({
    accountId,
    identityRef,
    requestGenerationRef,
    open,
    openRef,
    onNotice: addNotice,
    setIsSending,
    setError,
    setDraft,
  });
  const resetSupportForIdentity = support.resetForIdentity;
  const launcherRef = useAssistantUiEffects(
    open,
    messages,
    support.support?.messages,
    support.composingSupport,
    messageEndRef,
    setOpen,
    openRef,
    support.setHasUnread,
  );

  useLayoutEffect(() => {
    if (identityRef.current === accountId) return;
    identityRef.current = accountId;
    requestGenerationRef.current += 1;
    resetSupportForIdentity();
    setMessages([
      {
        id: "greeting",
        role: "assistant",
        text: "Hey! I'm the WRHSE assistant. Ask me about payments, wallets, shipping, or returns.",
      },
    ]);
    setDraft("");
    setIsSending(false);
    setError(null);
    setScannerOpen(false);
  }, [accountId, resetSupportForIdentity]);

  useEffect(() => {
    if (!merchantMode) return;
    setMessages((prev) =>
      prev.length === 1 && prev[0].id === "greeting"
        ? [
            {
              id: "greeting",
              role: "assistant",
              text: 'Hey! Scan or paste a ticket or order code and I\'ll check its status, or ask things like "how many orders today" or "how many tickets sold for <event>". I can also answer the usual payments/wallets/shipping/returns questions.',
            },
          ]
        : prev,
    );
  }, [merchantMode]);

  const sendText = (raw: string) =>
    sendAssistantQuestion({
      raw,
      isSending,
      inSupport: support.inSupport,
      sendSupportText: support.sendSupportText,
      messages,
      merchantMode,
      accountId,
      identityRef,
      requestGenerationRef,
      setMessages,
      setDraft,
      setError,
      setIsSending,
    });

  const handleSend = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendText(draft);
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" && !event.shiftKey)
      handleSend(event as unknown as React.FormEvent<HTMLFormElement>);
  };
  const handleScanned = (value: string) => {
    setScannerOpen(false);
    const match = value.trim().match(/\/verify\/([^/?#\s]+)/);
    const code = match ? match[1] : value.trim();
    if (code) void sendText(`Has ticket ${code} been used?`);
  };
  const placeholder = support.support
    ? "Message support…"
    : support.composingSupport
      ? "Describe what you need help with…"
      : merchantMode
        ? "Ask about your store…"
        : "Ask a question…";

  return {
    open,
    setOpen,
    messages,
    draft,
    setDraft,
    isSending,
    error,
    setError,
    scannerOpen,
    setScannerOpen,
    scanSupported,
    messageEndRef,
    launcherRef,
    support,
    merchantMode,
    placeholder,
    handleSend,
    handleKeyDown,
    handleScanned,
  };
}
