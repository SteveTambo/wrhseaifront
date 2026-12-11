import axios from "axios";
import { config } from "../config";
import { attachSessionExpiry } from "../lib/sessionExpiry";
import { attachIdempotentRetry } from "../lib/httpRetry";
import { attachApiErrorNormalizer } from "../lib/apiError";

declare module "axios" {
  interface AxiosRequestConfig {
    // Skip the sign-out that a SESSION_ENDED reply normally causes
    // (lib/sessionExpiry.js). For optional, page-enhancing calls only.
    keepSessionOnExpiry?: boolean;
    // Allow a POST to be retried only when its operation is safely repeatable.
    idempotent?: boolean;
  }
}

// The axios client for wrhseapi. makeRequest and writeClient are aliases
// kept for existing imports and mocks.
//
// withCredentials sends the httpOnly auth cookie. Tenant scoping is passed
// per call, since the marketplace spans many stores.
export const http = axios.create({
  baseURL: config.apiUrl,
  withCredentials: true,
  // Bound how long a hung request can block a caller's loading state. Nothing
  // on this client is a long-poll.
  timeout: 15000,
});

// Order matters; response interceptors run in registration order:
//   1. retry (GET only, lib/httpRetry.js). Retries pass through again, so
//      the later steps only see the final error.
//   2. normalize the { error: { code, message } } envelope onto
//      response.data.
//   3. session expiry, which reads response.data.code and so must follow 2.
attachIdempotentRetry(http);
attachApiErrorNormalizer(http);
attachSessionExpiry(http);
