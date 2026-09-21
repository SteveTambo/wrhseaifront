import axios from "axios";
import { config } from "../config";
import { attachSessionExpiry } from "../lib/sessionExpiry";
import { attachIdempotentRetry } from "../lib/httpRetry";
import { attachApiErrorNormalizer } from "../lib/apiError";

// The one axios client for wrhseapi. `makeRequest` (src/makeRequest.js) and
// `writeClient` (./storeApiClient.ts) are thin aliases of this instance, kept
// so existing imports and test mocks keep working.
//
// withCredentials sends the httpOnly `token` cookie set by /auth/login and
// /auth/register on every request; that is what authenticates account-scoped
// calls. Public storefront reads (/products, /categories, /sub-categories,
// /areas, /stores) need no credentials but are harmless with them.
//
// No forced tenantSlug: WRHSE is one shared marketplace with many tenant
// stores, so scoping (tenantSlug / areaSlug / none) is passed per call.
export const http = axios.create({
  baseURL: config.apiUrl,
  withCredentials: true,
  // Bound how long a hung request can block a caller's loading state. Nothing
  // on this client is a long-poll.
  timeout: 15000,
});

// ORDER MATTERS. Response interceptors run in registration order:
//   1. retry: GET-only, backoff, see lib/httpRetry.js. Retried requests pass
//      through every interceptor again, so 2 and 3 only see the final error.
//   2. normalize: copies the API's { error: { code, message } } envelope onto
//      response.data.code / .message.
//   3. session expiry: reads response.data.code, so it MUST run after 2.
//      Registered before the normalizer it never sees SESSION_ENDED, and an
//      expired session is never signed out.
attachIdempotentRetry(http);
attachApiErrorNormalizer(http);
attachSessionExpiry(http);
