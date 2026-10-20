import { useCallback, useEffect, useMemo, useState } from "react";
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
} from "../../api/merchantAgentApi";

/**
 * @param {import("../../api/merchantAgentApi").MerchantAgentScope} id
 * @param {{ title: () => string, description: () => string }} text
 */
const scope = (id, text) => ({
  id,
  // Read when rendered, so the text follows the active language.
  get title() {
    return text.title();
  },
  get description() {
    return text.description();
  },
});

/** @type {{ id: import("../../api/merchantAgentApi").MerchantAgentScope, title: string, description: string }[]} */
export const scopeOptions = [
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

export function getAgentErrorMessage(/** @type {any} */ error) {
  return (
    error?.response?.data?.message ||
    error?.response?.data?.error?.message ||
    error?.message ||
    i18n.t("agentAccess.requestFailed")
  );
}

function getMcpEndpoint() {
  try {
    return new URL("/mcp", config.apiUrl).toString();
  } catch {
    return `${String(config.apiUrl || "").replace(/\/$/, "")}/mcp`;
  }
}

/** @param {import("../../api/merchantAgentApi").MerchantAgentScope} scope */
export function isFreeAgentScope(scope) {
  return [
    "catalog:read",
    "catalog:draft",
    "orders:read",
    "messages:read",
  ].includes(scope);
}

/**
 * @param {{
 *   refresh: () => Promise<void>,
 *   setError: (message: string) => void,
 *   setActionKey: (id: string | null) => void,
 *   setNewKey: (key: string) => void
 * }} deps
 */
function useAgentKeyConfirmation({
  refresh,
  setError,
  setActionKey,
  setNewKey,
}) {
  const [confirmation, setConfirmation] = useState(
    /** @type {{ key: import("../../api/merchantAgentApi").MerchantAgentKey, message: string, label: string, action: (id: string) => Promise<unknown>, clearNewKey?: boolean } | null} */ (
      null
    ),
  );

  /** @param {import("../../api/merchantAgentApi").MerchantAgentKey} key @param {string} message @param {string} label @param {(id: string) => Promise<unknown>} action @param {boolean} [clearNewKey] */
  const confirmAndRun = (key, message, label, action, clearNewKey = false) =>
    setConfirmation({ key, message, label, action, clearNewKey });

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
  const [keys, setKeys] = useState(
    /** @type {import("../../api/merchantAgentApi").MerchantAgentKey[]} */ ([]),
  );
  const [subscription, setSubscription] = useState(
    /** @type {import("../../api/merchantAgentApi").MerchantAgentSubscription | null} */ (
      null
    ),
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [scopes, setScopes] = useState(
    /** @type {import("../../api/merchantAgentApi").MerchantAgentScope[]} */ ([
      "catalog:read",
      "catalog:draft",
    ]),
  );
  const [newKey, setNewKey] = useState("");
  const [copied, setCopied] = useState(false);
  const [actionKey, setActionKey] = useState(
    /** @type {string | null} */ (null),
  );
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

  /** @param {import("../../api/merchantAgentApi").MerchantAgentScope} scope */
  const toggleScope = (scope) => {
    if (!isFreeAgentScope(scope) && subscription?.tier !== "PRO") return;
    setScopes((current) => {
      const next = current.includes(scope)
        ? current.filter((item) => item !== scope)
        : [...current, scope];
      return next;
    });
  };

  /** @param {React.FormEvent<HTMLFormElement>} event */
  const createKey = async (event) => {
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

  /** @param {string} value */
  const copy = async (value) => {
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

  /** @param {import("../../api/merchantAgentApi").MerchantAgentKey} key */
  const revoke = (key) =>
    confirmAndRun(
      key,
      i18n.t("agentAccess.confirmRevoke", { name: key.name }),
      i18n.t("agentAccess.revoke"),
      revokeMerchantAgentKey,
    );

  /** @param {import("../../api/merchantAgentApi").MerchantAgentKey} key */
  const remove = (key) =>
    confirmAndRun(
      key,
      i18n.t("agentAccess.confirmDelete", { name: key.name }),
      i18n.t("agentAccess.delete"),
      deleteMerchantAgentKey,
    );

  /** @param {import("../../api/merchantAgentApi").MerchantAgentKey} key */
  const rotate = (key) =>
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
