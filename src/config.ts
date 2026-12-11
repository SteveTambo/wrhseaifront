const env = import.meta.env;

const requiredNames = [
  "VITE_API_URL",
  "VITE_CREATE_INTENT_URL",
  "VITE_PAYMENTS_API_URL",
  "VITE_SOLANA_CLUSTER",
  "VITE_SOLANA_RPC",
  "VITE_USDC_MINT_ADDRESS",
  "VITE_PUBLIC_SITE_URL",
  "VITE_CLOUDINARY_CLOUD_NAME",
  "VITE_CLOUDINARY_UPLOAD_PRESET",
];
if (env.VITE_EVM_CHECKOUT === "true" && env.VITE_ARC_CHECKOUT === "true")
  requiredNames.push(
    "VITE_WALLETCONNECT_PROJECT_ID",
    "VITE_ARC_PAYMENT_CONTRACT",
    "VITE_ARC_QUOTE_AUTHORIZER",
  );

export const config = Object.freeze({
  apiUrl: env.VITE_API_URL || "",
  // Public checkout status stays on the storefront origin in production.
  // Authenticated API calls remain on VITE_API_URL so host-only session cookies
  // continue to be sent.
  publicApiUrl: env.PROD ? "/api" : env.VITE_API_URL || "",
  createIntentUrl: env.VITE_CREATE_INTENT_URL || "",
  paymentsApiUrl: env.VITE_PAYMENTS_API_URL || "",
  solanaCluster: env.VITE_SOLANA_CLUSTER || "",
  solanaRpc: env.VITE_SOLANA_RPC || "",
  usdcMintAddress: env.VITE_USDC_MINT_ADDRESS || "",
  hbxMintAddress: env.VITE_HBX_MINT_ADDRESS || "",
  publicSiteUrl: env.VITE_PUBLIC_SITE_URL || "",
  cloudinaryCloudName: env.VITE_CLOUDINARY_CLOUD_NAME || "",
  cloudinaryUploadPreset: env.VITE_CLOUDINARY_UPLOAD_PRESET || "",
  walletConnectProjectId: env.VITE_WALLETCONNECT_PROJECT_ID || "",
  arcPaymentContract: env.VITE_ARC_PAYMENT_CONTRACT || "",
  arcQuoteAuthorizer: env.VITE_ARC_QUOTE_AUTHORIZER || "",
  usdcToHbxRate: env.VITE_USDC_TO_HBX_RATE || "",
  sentryDsn: env.VITE_SENTRY_DSN || "",
  release: env.VITE_RELEASE || "",
  mode: env.MODE,
});

export function validateConfig() {
  const missing = requiredNames.filter((name) => {
    const value = env[name];
    return value === undefined || String(value).trim() === "";
  });
  if (missing.length > 0) {
    throw new Error(
      `Missing required frontend configuration: ${missing.join(", ")}`,
    );
  }
  return config;
}

export function getCreateIntentUrl() {
  return env.VITE_CREATE_INTENT_URL || "";
}
