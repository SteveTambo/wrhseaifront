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

// The signed-in account's id as the query scope sees it (null when signed
// out or outside the provider).
export function useAccountScope() {
  return useContext(AccountQueryScope);
}
