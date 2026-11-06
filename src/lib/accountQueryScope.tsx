import type { Query } from "@tanstack/react-query";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useSelector } from "react-redux";
import { selectCurrentUser } from "../redux/authSlice";

const AccountQueryScope = createContext<string | null>(null);

export function AccountQueryProvider({ children }: { children: ReactNode }) {
  const user = useSelector(selectCurrentUser);
  return (
    <AccountQueryScope.Provider value={user ? String(user.id) : null}>
      {children}
    </AccountQueryScope.Provider>
  );
}

// Keep domain prefixes and filter positions stable for existing invalidations.
export function useAccountQueryKey(key: readonly unknown[]) {
  const accountId = useContext(AccountQueryScope);
  const serialized = JSON.stringify(key);
  return useMemo(() => {
    const base = JSON.parse(serialized) as unknown[];
    return accountId === null ? base : [...base, { accountId }];
  }, [accountId, serialized]);
}

// Same key shape as useAccountQueryKey for invalidations outside React (e.g. hooks
// that use the module queryClient). Mirrors AccountQueryProvider: scoped only
// when user is non-null; accountId is String(user.id) (including "undefined"
// when id is missing on a persisted legacy user).
export function accountScopedQueryKey(
  user: { id?: string | number } | null | undefined,
  key: readonly unknown[],
): readonly unknown[] {
  if (user == null) return [...key];
  return [...key, { accountId: String(user.id) }];
}

// Match every query for this domain that belongs to the same account (all search
// variants end with { accountId }). When user is null, only keys with no
// account segment match (legacy tests / unsigned routes).
export function accountScopedPrefixPredicate(
  prefix: string,
  user: { id?: string | number } | null | undefined,
): (query: Query) => boolean {
  const expected = user == null ? null : String(user.id);
  return (query: Query) => {
    const key = query.queryKey;
    if (String(key[0]) !== prefix) return false;
    const last = key[key.length - 1];
    const scope =
      last &&
      typeof last === "object" &&
      !Array.isArray(last) &&
      "accountId" in (last as object)
        ? String((last as { accountId: unknown }).accountId)
        : null;
    if (expected === null) return scope === null;
    return scope === expected;
  };
}

// The signed-in account's id as the query scope sees it (null when signed
// out or outside the provider).
export function useAccountScope() {
  return useContext(AccountQueryScope);
}
