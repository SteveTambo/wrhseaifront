import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { MutableRefObject, RefObject } from "react";
import { useSelector } from "react-redux";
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
import { useAssistantAgentChat } from "./useAssistantAgentChat";
import type { AssistantMessage } from "./assistantSupportSession";
import { useAssistantSend } from "./useAssistantSend";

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
  const agent = useAssistantAgentChat({
    accountId,
    identityRef,
    requestGenerationRef,
    open,
    openRef,
    merchantMode,
    inSupport: support.inSupport,
    onNotice: addNotice,
    setIsSending,
    setError,
    setDraft,
  });
  const resetAgentForIdentity = agent.resetForIdentity;
  const launcherRef = useAssistantUiEffects(
    open,
    messages,
    support.support?.messages || agent.agentChat?.messages,
    support.composingSupport || agent.composingAgent,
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
    resetAgentForIdentity();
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
  }, [accountId, resetSupportForIdentity, resetAgentForIdentity]);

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

  const { handleSend, handleKeyDown, handleScanned, placeholder } =
    useAssistantSend({
      agent,
      support,
      isSending,
      messages,
      merchantMode,
      accountId,
      identityRef,
      requestGenerationRef,
      setMessages,
      setDraft,
      setError,
      setIsSending,
      setScannerOpen,
      draft,
    });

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
    agent,
    merchantMode,
    placeholder,
    handleSend,
    handleKeyDown,
    handleScanned,
  };
}
