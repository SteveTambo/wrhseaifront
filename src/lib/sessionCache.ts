import type { Middleware } from "@reduxjs/toolkit";
import type { QueryClient, Query } from "@tanstack/react-query";

const PRIVATE_KEYS = new Set([
  "account-profile",
  "team-members",
  "team-products",
  "saved-store-session",
  "store-onboarding",
  "merchant-store-profile-data",
  "merchant-products-overview",
  "product-form-reference",
  "merchant-product",
  "merchant-product-drafts",
  "merchantSidebar",
  "merchant-orders",
  "merchant-tickets",
  "ticket-reference-data",
  "my-store-profile-for-store-owner-check",
  "team-workspaces",
  "team-ticket-context",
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
