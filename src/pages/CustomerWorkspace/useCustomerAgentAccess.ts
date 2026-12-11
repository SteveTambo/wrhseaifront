import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  createBuyerAgentKey,
  deleteBuyerAgentKey,
  fetchBuyerAgentKeys,
  fetchBuyerAgentSubscription,
  revokeBuyerAgentKey,
  rotateBuyerAgentKey,
  type BuyerAgentKey,
  type BuyerAgentSubscription,
} from "../../api/buyerAgentApi";
import {
  type AgentScope,
  type BuyerAgentScope,
} from "../../api/merchantAgentApi";
import { getAgentErrorMessage } from "../Profile/useMerchantAgentAccess";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";

export type PendingAction = {
  key: BuyerAgentKey;
  action: "delete" | "revoke" | "rotate";
};

const BUYER_SCOPE_SET = new Set<AgentScope>([
  "checkout:purchase",
  "wishlist:read",
  "wishlist:track",
]);

function isBuyerScope(scope: AgentScope): scope is BuyerAgentScope {
  return BUYER_SCOPE_SET.has(scope);
}

export function useCustomerAgentAccess() {
  const { t } = useTranslation();
  const [keys, setKeys] = useState<BuyerAgentKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [subscription, setSubscription] =
    useState<BuyerAgentSubscription | null>(null);
  const [saving, setSaving] = useState(false);
  const [actionKey, setActionKey] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [actionPassword, setActionPassword] = useState("");
  const [scopes, setScopes] = useState<BuyerAgentScope[]>([
    "checkout:purchase",
  ]);
  const [newKey, setNewKey] = useState("");
  const [copied, setCopied] = useState(false);
  const [confirmation, setConfirmation] = useState<PendingAction | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setKeys(await fetchBuyerAgentKeys());
    } catch (requestError) {
      setError(getAgentErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    let active = true;
    fetchBuyerAgentSubscription()
      .then((value) => {
        if (active) setSubscription(value);
      })
      .catch((requestError) => {
        if (active) setError(getAgentErrorMessage(requestError));
      });
    return () => {
      active = false;
    };
  }, []);

  const toggleScope = (scope: BuyerAgentScope) => {
    setScopes((current) =>
      current.includes(scope)
        ? current.filter((item) => item !== scope)
        : [...current, scope],
    );
  };

  const createKey = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNewKey("");
    try {
      const created = await createBuyerAgentKey({
        name: name.trim(),
        scopes,
        currentPassword,
      });
      setNewKey(created.key || "");
      setName("");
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
      setError(t("agentAccess.clipboardBlocked"));
    }
  };

  const runConfirmedAction = async () => {
    if (!confirmation) return;
    if (confirmation.action === "rotate" && !actionPassword.trim()) return;
    const pending = confirmation;
    setActionKey(pending.key.id);
    setError("");
    try {
      if (pending.action === "revoke") {
        await revokeBuyerAgentKey(pending.key.id);
      } else if (pending.action === "delete") {
        await deleteBuyerAgentKey(pending.key.id);
      } else {
        const rotated = await rotateBuyerAgentKey(pending.key.id, {
          name: pending.key.name,
          scopes: pending.key.scopes.filter(isBuyerScope),
          currentPassword: actionPassword,
        });
        setNewKey(rotated.key || "");
      }
      setConfirmation(null);
      setActionPassword("");
      await refresh();
    } catch (requestError) {
      setError(getAgentErrorMessage(requestError));
    } finally {
      setActionKey(null);
      setActionPassword("");
    }
  };

  return {
    keys,
    loading,
    subscription,
    setSubscription,
    saving,
    actionKey,
    error,
    name,
    setName,
    currentPassword,
    setCurrentPassword,
    actionPassword,
    setActionPassword,
    scopes,
    toggleScope,
    newKey,
    copied,
    copy,
    confirmation,
    setConfirmation,
    createKey,
    runConfirmedAction,
  };
}
