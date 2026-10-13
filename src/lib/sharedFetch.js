import { queryClient } from "./queryClient";

// Collapses identical requests that overlap in time into one. Two screens that
// mount together and each ask for the same thing (the store profile, the saved
// payment key, the account) share a single request. Nothing is kept once it
// settles, so the next call always reads fresh data. `scope` is the account
// id, so one account's pending answer is never handed to another.
/**
 * @template T
 * @param {string|null|undefined} scope
 * @param {string} name
 * @param {() => Promise<T>} queryFn
 * @returns {Promise<T>}
 */
export function fetchShared(scope, name, queryFn) {
  return queryClient.fetchQuery({
    queryKey: ["shared-fetch", scope ?? "guest", name],
    queryFn,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
}
