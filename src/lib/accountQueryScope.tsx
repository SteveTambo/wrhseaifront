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

// The signed-in account's id as the query scope sees it (null when signed
// out or outside the provider).
export function useAccountScope() {
  return useContext(AccountQueryScope);
}
