import axios from "axios";
import { attachSessionExpiry } from "./lib/sessionExpiry";
import { attachIdempotentRetry } from "./lib/httpRetry";
import { attachApiErrorNormalizer } from "./lib/apiError";
import { config } from "./config";

// withCredentials: true sends the httpOnly `token` cookie set by
// /auth/login and /auth/register on every request — that's what
// authenticates account-scoped calls (/account/me, /webthree/tenant-
// payment-config/my-key, etc). There's no static storefront-read token
// anymore: GET /products, /categories, /sub-categories, /areas, /stores
// are genuinely public routes (see wrhseapi/routes), matching what
// Strapi's Public role already meant in practice.
//
// No forced tenantSlug here — WRHSE is a shared marketplace (one site,
// many tenant "stores"), not one deployment per tenant, so which
// tenant/area/store a request is scoped to varies per page: a Store page
// passes its own tenantSlug, an Area page passes areaSlug, and the
// marketplace-wide homepage feed passes neither. Callers pass whatever
// scoping they need directly as params.
export const makeRequest = axios.create({
  baseURL: config.apiUrl,
  withCredentials: true,
  // Hardening: bound how long a hung request can block a caller's loading
  // state. Every route on this client is an ordinary request/response API
  // call (catalog reads, auth, orders, uploads' metadata) — none of them
  // are long-polls or expected to legitimately take longer than this.
  timeout: 15000,
});

// GET-only retry with backoff — see src/lib/httpRetry.js. Every mutation
// this client makes (auth, orders, store setup, etc.) is a non-GET call and
// is therefore never auto-retried.
attachIdempotentRetry(makeRequest);
attachApiErrorNormalizer(makeRequest);

// Signs the browser out if the API says the session has ended. Every
// wrhseapi client does this; see lib/sessionExpiry.js for why.
attachSessionExpiry(makeRequest);
