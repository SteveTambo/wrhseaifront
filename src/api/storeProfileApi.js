import axios from "axios";
import { attachSessionExpiry } from "../lib/sessionExpiry";
import { attachApiErrorNormalizer } from "../lib/apiError";

// A logged-in merchant editing their OWN store profile (name/description/
// logo/banner/area) — distinct from api/marketplaceApi.js (public
// browsing of everyone's store profiles) and api/tenantConfigApi.js
// (the ivanaservertenant payments key, unrelated data). Auth is just the
// httpOnly login cookie (withCredentials) — wrhseapi resolves the tenant
// server-side from that account's already-registered TenantPaymentConfig
// row (middleware/accountTenantScope.js), not a re-typed tenant API key.
const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
  timeout: 15000,
});
attachSessionExpiry(client); // see lib/sessionExpiry.js
attachApiErrorNormalizer(client);

// GET /stores/me/mine — whichever store profile the logged-in account
// already owns, if any (null otherwise). Used to pre-fill the Store
// Profile form.
export async function fetchMyStoreProfile() {
  const { data } = await client.get("/stores/me/mine");
  return data.data; // store object or null
}

export async function setMyStoreProfile({
  name,
  description,
  logoUrl,
  bannerUrl,
  areaSlugs,
  shippingScope,
  country,
  isPublic,
  acceptsDonations,
  donationReason,
  publicationFeeIntentId,
  publicationFeeTxSignature,
}) {
  const { data } = await client.put("/stores/me", {
    name,
    description,
    logoUrl,
    bannerUrl,
    areaSlugs,
    // For an API still on single-area stores (mid-deploy); the current one
    // reads areaSlugs and ignores this.
    areaSlug: areaSlugs?.[0],
    shippingScope,
    country,
    isPublic,
    acceptsDonations,
    donationReason,
    publicationFeeIntentId,
    publicationFeeTxSignature,
  });
  return data.data;
}

export async function createStorePublicationFeeIntent(idempotencyKey) {
  const { data } = await client.post(
    "/webthree/create-store-publication-fee-intent",
    {
      idempotencyKey,
    },
  );
  return data;
}
