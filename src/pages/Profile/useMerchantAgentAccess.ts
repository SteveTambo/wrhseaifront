import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { config } from "../../config";
import i18n from "../../i18n";
import "../../i18n/lazy";
import {
  createMerchantAgentKey,
  fetchMerchantAgentKeys,
  deleteMerchantAgentKey,
  revokeMerchantAgentKey,
  rotateMerchantAgentKey,
  fetchMerchantAgentSubscription,
  type MerchantAgentKey,
  type MerchantAgentScope,
  type MerchantAgentSubscription,
} from "../../api/merchantAgentApi";
import { asApiError } from "../../lib/apiErrorMessage";

interface ScopeOption {
  id: MerchantAgentScope;
  title: string;
  description: string;
}

const scope = (
  id: MerchantAgentScope,
  text: { title: () => string; description: () => string },
): ScopeOption => ({
  id,
  // Read when rendered, so the text follows the active language.
  get title() {
    return text.title();
  },
  get description() {
    return text.description();
  },
});

export const scopeOptions: ScopeOption[] = [
  scope("catalog:read", {
    title: () => i18n.t("agentAccess.scopes.read.title"),
    description: () => i18n.t("agentAccess.scopes.read.description"),
  }),
  scope("catalog:draft", {
    title: () => i18n.t("agentAccess.scopes.draft.title"),
    description: () => i18n.t("agentAccess.scopes.draft.description"),
  }),
  scope("catalog:write", {
    title: () => i18n.t("agentAccess.scopes.write.title"),
    description: () => i18n.t("agentAccess.scopes.write.description"),
  }),
  scope("catalog:direct_publish", {
    title: () => i18n.t("agentAccess.scopes.directPublish.title"),
    description: () => i18n.t("agentAccess.scopes.directPublish.description"),
  }),
  scope("catalog:publish", {
    title: () => i18n.t("agentAccess.scopes.publish.title"),
    description: () => i18n.t("agentAccess.scopes.publish.description"),
  }),
  scope("store:write", {
    title: () => i18n.t("agentAccess.scopes.storeWrite.title"),
    description: () => i18n.t("agentAccess.scopes.storeWrite.description"),
  }),
  scope("catalog:manage", {
    title: () => i18n.t("agentAccess.scopes.manage.title"),
    description: () => i18n.t("agentAccess.scopes.manage.description"),
  }),
  scope("orders:read", {
    title: () => i18n.t("agentAccess.scopes.ordersRead.title"),
    description: () => i18n.t("agentAccess.scopes.ordersRead.description"),
  }),
  scope("checkout:purchase", {
    title: () => i18n.t("agentAccess.scopes.checkoutPurchase.title"),
    description: () =>
      i18n.t("agentAccess.scopes.checkoutPurchase.description"),
  }),
  scope("orders:manage", {
    title: () => i18n.t("agentAccess.scopes.ordersManage.title"),
    description: () => i18n.t("agentAccess.scopes.ordersManage.description"),
  }),
  scope("messages:read", {
    title: () => i18n.t("agentAccess.scopes.messagesRead.title"),
    description: () => i18n.t("agentAccess.scopes.messagesRead.description"),
  }),
  scope("messages:write", {
    title: () => i18n.t("agentAccess.scopes.messagesWrite.title"),
    description: () => i18n.t("agentAccess.scopes.messagesWrite.description"),
  }),
];

export function getAgentErrorMessage(error: unknown): string {
  const apiError = asApiError(error);
  return (
    apiError.response?.data?.message ||
    apiError.response?.data?.error?.message ||
    apiError.message ||
    i18n.t("agentAccess.requestFailed")
  );
}

function getMcpEndpoint(): string {
  try {
    return new URL("/mcp", config.apiUrl).toString();
  } catch {
    return `${String(config.apiUrl || "").replace(/\/$/, "")}/mcp`;
  }
}

export function isFreeAgentScope(scope: MerchantAgentScope): boolean {
  return [
    "catalog:read",
    "catalog:draft",
    "orders:read",
    "checkout:purchase",
    "messages:read",
  ].includes(scope);
}

interface AgentKeyConfirmationDeps {
  refresh: () => Promise<void>;
  setError: (message: string) => void;
  setActionKey: (id: string | null) => void;
  setNewKey: (key: string) => void;
}

export interface AgentKeyConfirmation {
  key: MerchantAgentKey;
  message: string;
  label: string;
  action: (id: string) => Promise<unknown>;
  clearNewKey?: boolean;
}

function useAgentKeyConfirmation({
  refresh,
  setError,
  setActionKey,
  setNewKey,
}: AgentKeyConfirmationDeps) {
  const [confirmation, setConfirmation] = useState<AgentKeyConfirmation | null>(
    null,
  );

  const confirmAndRun = (
    key: MerchantAgentKey,
    message: string,
    label: string,
    action: (id: string) => Promise<unknown>,
    clearNewKey = false,
  ) => setConfirmation({ key, message, label, action, clearNewKey });

  const cancelConfirmation = () => setConfirmation(null);

  const runConfirmedAction = async () => {
    if (!confirmation) return;
    const pending = confirmation;
    setActionKey(pending.key.id);
    setError("");
    if (pending.clearNewKey) setNewKey("");
    try {
      await pending.action(pending.key.id);
      setConfirmation(null);
      await refresh();
    } catch (requestError) {
      setError(getAgentErrorMessage(requestError));
    } finally {
      setActionKey(null);
    }
  };

  return {
    cancelConfirmation,
    confirmAndRun,
    confirmation,
    runConfirmedAction,
  };
}

export default function useMerchantAgentAccess() {
  const [keys, setKeys] = useState<MerchantAgentKey[]>([]);
  const [subscription, setSubscription] =
    useState<MerchantAgentSubscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [scopes, setScopes] = useState<MerchantAgentScope[]>([
    "catalog:read",
    "catalog:draft",
  ]);
  const [newKey, setNewKey] = useState("");
  const [copied, setCopied] = useState(false);
  const [actionKey, setActionKey] = useState<string | null>(null);
  const endpoint = useMemo(getMcpEndpoint, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [nextKeys, nextSubscription] = await Promise.all([
        fetchMerchantAgentKeys(),
        fetchMerchantAgentSubscription(),
      ]);
      setKeys(nextKeys);
      setSubscription(nextSubscription);
    } catch (requestError) {
      setError(getAgentErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const toggleScope = (scope: MerchantAgentScope) => {
    if (!isFreeAgentScope(scope) && subscription?.tier !== "PRO") return;
    setScopes((current) => {
      const next = current.includes(scope)
        ? current.filter((item) => item !== scope)
        : [...current, scope];
      return next;
    });
  };

  const createKey = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNewKey("");
    try {
      const created = await createMerchantAgentKey({
        name: name.trim(),
        scopes,
      });
      setNewKey(created.key || "");
      setName("");
      await refresh();
    } catch (requestError) {
      setError(getAgentErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  };

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError(i18n.t("agentAccess.clipboardBlocked"));
    }
  };

  const {
    cancelConfirmation,
    confirmAndRun,
    confirmation,
    runConfirmedAction,
  } = useAgentKeyConfirmation({ refresh, setError, setActionKey, setNewKey });

  const revoke = (key: MerchantAgentKey) =>
    confirmAndRun(
      key,
      i18n.t("agentAccess.confirmRevoke", { name: key.name }),
      i18n.t("agentAccess.revoke"),
      revokeMerchantAgentKey,
    );

  const remove = (key: MerchantAgentKey) =>
    confirmAndRun(
      key,
      i18n.t("agentAccess.confirmDelete", { name: key.name }),
      i18n.t("agentAccess.delete"),
      deleteMerchantAgentKey,
    );

  const rotate = (key: MerchantAgentKey) =>
    confirmAndRun(
      key,
      i18n.t("agentAccess.confirmRotate", { name: key.name }),
      i18n.t("agentAccess.rotate"),
      async (id) => {
        const rotated = await rotateMerchantAgentKey(id, {
          name: key.name,
          scopes:
            subscription?.tier === "PRO"
              ? key.scopes
              : key.scopes.filter(isFreeAgentScope),
        });
        setNewKey(rotated.key || "");
      },
      true,
    );

  return {
    actionKey,
    copy,
    copied,
    cancelConfirmation,
    confirmation,
    createKey,
    endpoint,
    error,
    keys,
    loading,
    name,
    newKey,
    remove,
    revoke,
    rotate,
    runConfirmedAction,
    refresh,
    saving,
    scopes,
    subscription,
    setName,
    toggleScope,
  };
}
