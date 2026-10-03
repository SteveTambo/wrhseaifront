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
  "merchant-orders",
  "merchant-tickets",
  "ticket-reference-data",
  "my-store-profile-for-store-owner-check",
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
      const before = getState().auth.user?.id;
      const result = next(action);
      const after = getState().auth.user?.id;
      if (String(before) !== String(after)) {
        void client.cancelQueries({ predicate: isPrivateQuery });
        client.removeQueries({ predicate: isPrivateQuery });
      }
      return result;
    };
}
