import { useCallback, useEffect, useMemo, useState } from "react";
import { config } from "../../config";
import {
  createMerchantAgentKey,
  fetchMerchantAgentKeys,
  deleteMerchantAgentKey,
  revokeMerchantAgentKey,
  rotateMerchantAgentKey,
} from "../../api/merchantAgentApi";

/** @type {{ id: import("../../api/merchantAgentApi").MerchantAgentScope, title: string, description: string }[]} */
export const scopeOptions = [
  {
    id: "catalog:read",
    title: "Read store data",
    description:
      "Read your areas, categories, listings, drafts and store profile, and browse public storefronts and live listings. No buyer information: orders, tickets and messages are separate permissions below.",
  },
  {
    id: "catalog:write",
    title: "Create and edit listings",
    description:
      "Create and update product or event drafts; edit published product descriptions, images, prices, stock, payment methods and categories; archive or restore products. Published titles, event details and screening capacities stay locked.",
  },
  {
    id: "catalog:publish",
    title: "Publish drafts",
    description:
      "Allow this agent to publish validated product and event drafts in your store.",
  },
  {
    id: "catalog:manage",
    title: "Manage categories",
    description:
      "Create and edit categories and sub-categories, manage their links and images, and delete categories. Active products are archived automatically; upcoming events or screenings block deletion.",
  },
  {
    id: "store:write",
    title: "Edit store profile",
    description:
      "Update store details, areas, delivery settings, location, donations and logo or banner image URLs. Store publication stays merchant-controlled.",
  },
  {
    id: "orders:read",
    title: "Read orders and tickets",
    description:
      "See your orders and event tickets, including each buyer's name, contact and delivery details. Collection and admission codes are never shown.",
  },
  {
    id: "messages:read",
    title: "Read buyer messages",
    description:
      "Read your private conversations with buyers. Buyer email addresses are not shown.",
  },
  {
    id: "messages:write",
    title: "Reply to buyers",
    description:
      "Send messages to buyers in your store's conversations, as your store.",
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

export default function useMerchantAgentAccess() {
  const [keys, setKeys] = useState(
    /** @type {import("../../api/merchantAgentApi").MerchantAgentKey[]} */ ([]),
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [scopes, setScopes] = useState(
    /** @type {import("../../api/merchantAgentApi").MerchantAgentScope[]} */ ([
      "catalog:read",
      "catalog:write",
    ]),
  );
  const [newKey, setNewKey] = useState("");
  const [copied, setCopied] = useState(false);
  const [actionKey, setActionKey] = useState(
    /** @type {string | null} */ (null),
  );
  const endpoint = useMemo(() => {
    try {
      return new URL("/mcp", config.apiUrl).toString();
    } catch {
      return `${String(config.apiUrl || "").replace(/\/$/, "")}/mcp`;
    }
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setKeys(await fetchMerchantAgentKeys());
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
    setScopes((current) => {
      const next = current.includes(scope)
        ? current.filter((item) => item !== scope)
        : [...current, scope];
      return scope === "catalog:write" && !next.includes(scope)
        ? next.filter((item) => item !== "catalog:publish")
        : next;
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
  const confirmAndRun = async (key, question, action) => {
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
    saving,
    scopes,
    setName,
    toggleScope,
  };
}
