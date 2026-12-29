// Keep this explicit allowlist instead of retaining the entire import.meta.env
// object: Vite may inline every VITE_* value when that object is serialized.
const env = {
  VITE_API_URL: import.meta.env.VITE_API_URL,
  VITE_CREATE_INTENT_URL: import.meta.env.VITE_CREATE_INTENT_URL,
  VITE_PAYMENTS_API_URL: import.meta.env.VITE_PAYMENTS_API_URL,
  VITE_SOLANA_CLUSTER: import.meta.env.VITE_SOLANA_CLUSTER,
  VITE_USDC_MINT_ADDRESS: import.meta.env.VITE_USDC_MINT_ADDRESS,
  VITE_HBX_MINT_ADDRESS: import.meta.env.VITE_HBX_MINT_ADDRESS,
  VITE_PUBLIC_SITE_URL: import.meta.env.VITE_PUBLIC_SITE_URL,
  VITE_WALLETCONNECT_PROJECT_ID: import.meta.env.VITE_WALLETCONNECT_PROJECT_ID,
  VITE_ARC_PAYMENT_CONTRACT: import.meta.env.VITE_ARC_PAYMENT_CONTRACT,
  VITE_ARC_QUOTE_AUTHORIZER: import.meta.env.VITE_ARC_QUOTE_AUTHORIZER,
  VITE_ARC_ESCROW_CONTRACT: import.meta.env.VITE_ARC_ESCROW_CONTRACT,
  VITE_ARC_ESCROW_QUOTE_AUTHORIZER: import.meta.env
    .VITE_ARC_ESCROW_QUOTE_AUTHORIZER,
  VITE_SOLANA_ESCROW_CHECKOUT: import.meta.env.VITE_SOLANA_ESCROW_CHECKOUT,
  VITE_SOLANA_ESCROW_PROGRAM_ID: import.meta.env.VITE_SOLANA_ESCROW_PROGRAM_ID,
  VITE_USDC_TO_HBX_RATE: import.meta.env.VITE_USDC_TO_HBX_RATE,
  VITE_SENTRY_DSN: import.meta.env.VITE_SENTRY_DSN,
  VITE_RELEASE: import.meta.env.VITE_RELEASE,
  VITE_EVM_CHECKOUT: import.meta.env.VITE_EVM_CHECKOUT,
  VITE_ARC_CHECKOUT: import.meta.env.VITE_ARC_CHECKOUT,
  MODE: import.meta.env.MODE,
  PROD: import.meta.env.PROD,
};

const requiredNames = [
  "VITE_API_URL",
  "VITE_CREATE_INTENT_URL",
  "VITE_PAYMENTS_API_URL",
  "VITE_SOLANA_CLUSTER",
  "VITE_USDC_MINT_ADDRESS",
  "VITE_PUBLIC_SITE_URL",
];
if (env.VITE_EVM_CHECKOUT === "true" && env.VITE_ARC_CHECKOUT === "true")
  requiredNames.push(
    "VITE_WALLETCONNECT_PROJECT_ID",
    "VITE_ARC_PAYMENT_CONTRACT",
    "VITE_ARC_QUOTE_AUTHORIZER",
  );
if (env.VITE_SOLANA_ESCROW_CHECKOUT === "true")
  requiredNames.push("VITE_SOLANA_ESCROW_PROGRAM_ID");

export const config = Object.freeze({
  apiUrl: env.VITE_API_URL || "",
  // Public checkout status stays on the storefront origin in production.
  // Authenticated API calls remain on VITE_API_URL so host-only session cookies
  // continue to be sent.
  publicApiUrl: env.PROD ? "/api" : env.VITE_API_URL || "",
  createIntentUrl: env.VITE_CREATE_INTENT_URL || "",
  paymentsApiUrl: env.VITE_PAYMENTS_API_URL || "",
  solanaCluster: env.VITE_SOLANA_CLUSTER || "",
  solanaRpc: `${String(env.VITE_API_URL || "").replace(/\/+$/, "")}/solana/rpc`,
  usdcMintAddress: env.VITE_USDC_MINT_ADDRESS || "",
  hbxMintAddress: env.VITE_HBX_MINT_ADDRESS || "",
  publicSiteUrl: env.VITE_PUBLIC_SITE_URL || "",
  walletConnectProjectId: env.VITE_WALLETCONNECT_PROJECT_ID || "",
  arcPaymentContract: env.VITE_ARC_PAYMENT_CONTRACT || "",
  arcQuoteAuthorizer: env.VITE_ARC_QUOTE_AUTHORIZER || "",
  arcEscrowContract: env.VITE_ARC_ESCROW_CONTRACT || "",
  arcEscrowQuoteAuthorizer: env.VITE_ARC_ESCROW_QUOTE_AUTHORIZER || "",
  solanaEscrowCheckout: env.VITE_SOLANA_ESCROW_CHECKOUT === "true",
  solanaEscrowProgramId: env.VITE_SOLANA_ESCROW_PROGRAM_ID || "",
  usdcToHbxRate: env.VITE_USDC_TO_HBX_RATE || "",
  sentryDsn: env.VITE_SENTRY_DSN || "",
  release: env.VITE_RELEASE || "",
  mode: env.MODE,
});

export function validateConfig() {
  const missing = requiredNames.filter((name) => {
    const value = (env as Record<string, unknown>)[name];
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
  return import.meta.env.VITE_CREATE_INTENT_URL || "";
}
