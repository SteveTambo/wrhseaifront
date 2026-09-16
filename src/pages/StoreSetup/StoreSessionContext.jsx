import { createContext, useContext } from "react";

// Holds the merchant's resolved tenantSlug for the lifetime of one Store
// Setup visit — component state (see StoreSetupLayout), never
// localStorage/redux, cleared on refresh or navigating away. Deliberately
// not the tenant API key itself: nothing under Store Setup needs it (see
// StoreSetupLayout's fetchMySavedTenantApiKey comment), so it's never
// fetched into the browser here at all.
const StoreSessionContext = createContext(null);

export function useStoreSession() {
  const ctx = useContext(StoreSessionContext);
  if (!ctx) {
    throw new Error("useStoreSession must be called within StoreSetupLayout");
  }
  return ctx;
}

export function useOptionalStoreSession() {
  return useContext(StoreSessionContext);
}

export const StoreSessionProvider = StoreSessionContext.Provider;
