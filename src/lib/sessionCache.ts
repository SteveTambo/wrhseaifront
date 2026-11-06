import type { Middleware } from "@reduxjs/toolkit";
import type { QueryClient, Query } from "@tanstack/react-query";

// First segment of every account-scoped React Query key (useAccountQueryKey /
// accountScopedQueryKey). Keep in sync with CODE-SPEC "private caches" rule.
const PRIVATE_KEYS = new Set([
  "account-profile",
  "merchant-archived-products",
  "merchant-orders",
  "merchant-product",
  "merchant-product-drafts",
  "merchant-products-overview",
  "merchant-store-profile-data",
  "merchantSidebar",
  "my-store-profile-for-store-owner-check",
  "product-form-reference",
  "saved-store-session",
  "store-embed-origins",
  "store-onboarding",
  "team-ticket-context",
  "team-workspaces",
]);

export const isPrivateQuery = (query: Query) =>
  PRIVATE_KEYS.has(String(query.queryKey[0]));

type SessionState = { auth: { user: { id: string | number } | null } };

// All logout paths (including expiry and account deletion) use the same action.
// Cancellation prevents outstanding reads from repopulating a removed cache.
export function sessionCacheMiddleware(
  client: QueryClient,
): Middleware<object, SessionState> {
  return ({ getState }) =>
    (next) =>
    (action) => {
      // "" is signed out, so a user with no id still differs from none.
      const who = () => {
        const user = getState().auth.user;
        return user ? String(user.id ?? "unknown") : "";
      };
      const before = who();
      const result = next(action);
      if (before !== who()) {
        void client.cancelQueries({ predicate: isPrivateQuery });
        client.removeQueries({ predicate: isPrivateQuery });
      }
      return result;
    };
}
