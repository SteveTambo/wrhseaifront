import { createContext, useContext } from "react";
import i18n from "../../i18n";
import "../../i18n/lazy";

// The merchant's tenantSlug for this Store Setup visit, held in component
// state only. The tenant API key is never loaded here.
const StoreSessionContext = createContext(
  /** @type {{ tenantSlug: string, teamAccess?: boolean } | null} */ (null),
);

export function useStoreSession() {
  const ctx = useContext(StoreSessionContext);
  if (!ctx) {
    throw new Error(
      i18n.t("merchant.storeSessionContext.usestoresessionMustBeCalledWithin"),
    );
  }
  return ctx;
}

export function useOptionalStoreSession() {
  return useContext(StoreSessionContext);
}

export const StoreSessionProvider = StoreSessionContext.Provider;
