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
  fetchMerchantAgentActions,
  deleteMerchantAgentKey,
  revokeMerchantAgentKey,
  rotateMerchantAgentKey,
  fetchMerchantAgentSubscription,
  type MerchantAgentKey,
  type MerchantAgentAction,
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
  scope("wishlist:read", {
    title: () => i18n.t("agentAccess.scopes.wishlistRead.title"),
    description: () => i18n.t("agentAccess.scopes.wishlistRead.description"),
  }),
  scope("wishlist:track", {
    title: () => i18n.t("agentAccess.scopes.wishlistTrack.title"),
    description: () => i18n.t("agentAccess.scopes.wishlistTrack.description"),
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
  scope("agent-chat:worker", {
    title: () => i18n.t("agentAccess.scopes.agentChatWorker.title"),
    description: () => i18n.t("agentAccess.scopes.agentChatWorker.description"),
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
    "wishlist:read",
    "wishlist:track",
    "messages:read",
  ].includes(scope);
}

interface AgentKeyConfirmationDeps {
  actionPassword: string;
  refresh: () => Promise<void>;
  setError: (message: string) => void;
  setActionKey: (id: string | null) => void;
  setNewKey: (key: string) => void;
  setActionPassword: (password: string) => void;
}

export interface AgentKeyConfirmation {
  key: MerchantAgentKey;
  message: string;
  label: string;
  action: (id: string, password?: string) => Promise<unknown>;
  clearNewKey?: boolean;
  requiresPassword?: boolean;
}

function useAgentKeyConfirmation({
  actionPassword,
  refresh,
  setError,
  setActionKey,
  setNewKey,
  setActionPassword,
}: AgentKeyConfirmationDeps) {
  const [confirmation, setConfirmation] = useState<AgentKeyConfirmation | null>(
    null,
  );

  const confirmAndRun = (
    key: MerchantAgentKey,
    message: string,
    label: string,
    action: (id: string, password?: string) => Promise<unknown>,
    clearNewKey = false,
    requiresPassword = false,
  ) =>
    setConfirmation({
      key,
      message,
      label,
      action,
      clearNewKey,
      requiresPassword,
    });

  const cancelConfirmation = () => {
    setConfirmation(null);
    setActionPassword("");
  };

  const runConfirmedAction = async () => {
    if (!confirmation) return;
    if (confirmation.requiresPassword && !actionPassword.trim()) return;
    const pending = confirmation;
    setActionKey(pending.key.id);
    setError("");
    setActionPassword("");
    if (pending.clearNewKey) setNewKey("");
    try {
      if (pending.requiresPassword) {
        await pending.action(pending.key.id, actionPassword);
      } else {
        await pending.action(pending.key.id);
      }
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

type ConfirmAndRun = ReturnType<
  typeof useAgentKeyConfirmation
>["confirmAndRun"];

function confirmKeyAction(
  confirmAndRun: ConfirmAndRun,
  key: MerchantAgentKey,
  actionName: "revoke" | "delete",
  action: AgentKeyConfirmation["action"],
) {
  const isRevoke = actionName === "revoke";
  confirmAndRun(
    key,
    i18n.t(
      isRevoke ? "agentAccess.confirmRevoke" : "agentAccess.confirmDelete",
      { name: key.name },
    ),
    i18n.t(isRevoke ? "agentAccess.revoke" : "agentAccess.delete"),
    action,
  );
}

export default function useMerchantAgentAccess(
  initialScopes: MerchantAgentScope[] = ["catalog:read", "catalog:draft"],
) {
  const [keys, setKeys] = useState<MerchantAgentKey[]>([]);
  const [actions, setActions] = useState<MerchantAgentAction[]>([]);
  const [subscription, setSubscription] =
    useState<MerchantAgentSubscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [actionPassword, setActionPassword] = useState("");
  const [scopes, setScopes] = useState<MerchantAgentScope[]>(initialScopes);
  const [newKey, setNewKey] = useState("");
  const [copied, setCopied] = useState(false);
  const [actionKey, setActionKey] = useState<string | null>(null);
  const endpoint = useMemo(getMcpEndpoint, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [nextKeys, nextActions, nextSubscription] = await Promise.all([
        fetchMerchantAgentKeys(),
        fetchMerchantAgentActions(),
        fetchMerchantAgentSubscription(),
      ]);
      setKeys(nextKeys);
      setActions(nextActions);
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
      return current.includes(scope)
        ? current.filter((item) => item !== scope)
        : [...current, scope];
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
        currentPassword,
      });
      setNewKey(created.key || "");
      setName("");
      setCurrentPassword("");
      await refresh();
    } catch (requestError) {
      setError(getAgentErrorMessage(requestError));
    } finally {
      setCurrentPassword("");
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
  } = useAgentKeyConfirmation({
    actionPassword,
    refresh,
    setError,
    setActionKey,
    setNewKey,
    setActionPassword,
  });

  const revoke = (key: MerchantAgentKey) =>
    confirmKeyAction(confirmAndRun, key, "revoke", revokeMerchantAgentKey);

  const remove = (key: MerchantAgentKey) =>
    confirmKeyAction(confirmAndRun, key, "delete", deleteMerchantAgentKey);

  const rotate = (key: MerchantAgentKey) =>
    confirmAndRun(
      key,
      i18n.t("agentAccess.confirmRotate", { name: key.name }),
      i18n.t("agentAccess.rotate"),
      async (id, password) => {
        const rotated = await rotateMerchantAgentKey(id, {
          name: key.name,
          scopes:
            subscription?.tier === "PRO"
              ? key.scopes
              : key.scopes.filter(isFreeAgentScope),
          currentPassword: password || "",
        });
        setNewKey(rotated.key || "");
      },
      true,
      true,
    );

  return {
    actionKey,
    actionPassword,
    actions,
    copy,
    copied,
    cancelConfirmation,
    confirmation,
    createKey,
    currentPassword,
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
    setActionPassword,
    setCurrentPassword,
    toggleScope,
  };
}
