import { useCallback, useEffect, useMemo, useState } from "react";
import { config } from "../../config";
import {
  createMerchantAgentKey,
  fetchMerchantAgentKeys,
  deleteMerchantAgentKey,
  revokeMerchantAgentKey,
  rotateMerchantAgentKey,
  fetchMerchantAgentSubscription,
} from "../../api/merchantAgentApi";

/** @type {{ id: import("../../api/merchantAgentApi").MerchantAgentScope, title: string, description: string }[]} */
export const scopeOptions = [
  {
    id: "catalog:read",
    title: "Read store data",
    description:
      "Read your areas, categories, listings, drafts and store profile, and browse public storefronts and live listings. Order and ticket details are a separate permission.",
  },
  {
    id: "catalog:draft",
    title: "Create and edit drafts",
    description:
      "Create product drafts and update them before publishing. Free agents can publish validated drafts.",
  },
  {
    id: "catalog:write",
    title: "Edit and archive live listings",
    description:
      "Pro: edit published product details and archive or restore listings.",
  },
  {
    id: "catalog:direct_publish",
    title: "Publish products directly",
    description:
      "Pro: create a product and publish it immediately without the draft review step.",
  },
  {
    id: "catalog:publish",
    title: "Publish drafts",
    description:
      "Allow this agent to publish validated product and event drafts in your store.",
  },
  {
    id: "store:write",
    title: "Edit store profile",
    description:
      "Update store details, areas, delivery settings, location, donations and logo or banner image URLs. Store publication stays merchant-controlled.",
  },
  {
    id: "catalog:manage",
    title: "Manage categories",
    description:
      "Pro: create, edit and delete your store's categories and sub-categories.",
  },
  {
    id: "orders:read",
    title: "Read orders and tickets",
    description:
      "Read your store's orders, buyer contact and delivery details, and event tickets. Ticket codes and collection secrets are never shown.",
  },
  {
    id: "orders:manage",
    title: "Archive completed orders and used tickets",
    description:
      "Pro: archive delivered orders and redeemed tickets, then restore archived records. Order and admission history is retained.",
  },
  {
    id: "messages:read",
    title: "Read buyer messages",
    description:
      "Free and Pro: read your private conversations with buyers. Buyer email addresses are not shown.",
  },
  {
    id: "messages:write",
    title: "Reply to buyers",
    description:
      "Pro: send messages to buyers in your store's conversations, as your store.",
  },
];

export function getAgentErrorMessage(/** @type {any} */ error) {
  return (
    error?.response?.data?.message ||
    error?.response?.data?.error?.message ||
    error?.message ||
    "Could not complete the request."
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
    "catalog:publish",
    "orders:read",
    "messages:read",
  ].includes(scope);
}

/**
 * @param {{
 *   setActionKey: (id: string | null) => void,
 *   setError: (message: string) => void,
 *   refresh: () => Promise<void>
 * }} deps
 */
function createConfirmAndRun({ setActionKey, setError, refresh }) {
  /**
   * @param {import("../../api/merchantAgentApi").MerchantAgentKey} key
   * @param {string} question
   * @param {(id: string) => Promise<void>} action
   */
  return async (key, question, action) => {
    if (!window.confirm(question)) return;
    setActionKey(key.id);
    setError("");
    try {
      await action(key.id);
      await refresh();
    } catch (requestError) {
      setError(getAgentErrorMessage(requestError));
    } finally {
      setActionKey(null);
    }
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
      "catalog:publish",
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
      setError(
        "Clipboard access was blocked. Select and copy the value manually.",
      );
    }
  };

  /**
   * @param {import("../../api/merchantAgentApi").MerchantAgentKey} key
   * @param {string} question
   * @param {(id: string) => Promise<void>} action
   */
  const confirmAndRun = useMemo(
    () => createConfirmAndRun({ setActionKey, setError, refresh }),
    [refresh, setActionKey, setError],
  );

  /** @param {import("../../api/merchantAgentApi").MerchantAgentKey} key */
  const revoke = (key) =>
    confirmAndRun(
      key,
      `Revoke the key for “${key.name}”? Connected agents will stop working.`,
      revokeMerchantAgentKey,
    );

  /** @param {import("../../api/merchantAgentApi").MerchantAgentKey} key */
  const remove = (key) =>
    confirmAndRun(
      key,
      `Delete the revoked key “${key.name}”? This cannot be undone.`,
      deleteMerchantAgentKey,
    );

  /** @param {import("../../api/merchantAgentApi").MerchantAgentKey} key */
  const rotate = async (key) => {
    if (
      !window.confirm(
        `Rotate “${key.name}”? Its current secret will stop working immediately.`,
      )
    )
      return;
    setActionKey(key.id);
    setError("");
    setNewKey("");
    try {
      const rotated = await rotateMerchantAgentKey(key.id, {
        name: key.name,
        scopes: key.scopes,
      });
      setNewKey(rotated.key || "");
      await refresh();
    } catch (requestError) {
      setError(getAgentErrorMessage(requestError));
    } finally {
      setActionKey(null);
    }
  };

  return {
    actionKey,
    copy,
    copied,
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
    refresh,
    saving,
    scopes,
    subscription,
    setName,
    toggleScope,
  };
}
