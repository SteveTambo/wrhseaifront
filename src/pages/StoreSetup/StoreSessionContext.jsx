import { createContext, useContext } from "react";

// Holds the merchant's tenant API key + resolved tenantSlug for the
// lifetime of one Store Setup visit only — component state (see
// StoreSetupLayout), never localStorage/redux, cleared on refresh or
// navigating away. Same trust level as AccountPayments' key field: typed
// in once per session, not a persisted credential.
const StoreSessionContext = createContext(null);

export function useStoreSession() {
  const ctx = useContext(StoreSessionContext);
  if (!ctx) {
    throw new Error("useStoreSession must be called within StoreSetupLayout");
  }
  return ctx;
}

export const StoreSessionProvider = StoreSessionContext.Provider;
