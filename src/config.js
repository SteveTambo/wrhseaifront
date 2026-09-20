const env = import.meta.env;

function required(name) {
  const value = env[name];
  if (value === undefined || String(value).trim() === "") {
    throw new Error(`Missing required frontend configuration: ${name}`);
  }
  return value;
}

export const config = Object.freeze({
  apiUrl: required("VITE_API_URL"),
  createIntentUrl: required("VITE_CREATE_INTENT_URL"),
  paymentsApiUrl: required("VITE_PAYMENTS_API_URL"),
  solanaCluster: required("VITE_SOLANA_CLUSTER"),
  solanaRpc: required("VITE_SOLANA_RPC"),
  usdcMintAddress: required("VITE_USDC_MINT_ADDRESS"),
  publicSiteUrl: required("VITE_PUBLIC_SITE_URL"),
  cloudinaryCloudName: required("VITE_CLOUDINARY_CLOUD_NAME"),
  cloudinaryUploadPreset: required("VITE_CLOUDINARY_UPLOAD_PRESET"),
  usdcToHbxRate: env.VITE_USDC_TO_HBX_RATE || "",
  sentryDsn: env.VITE_SENTRY_DSN || "",
  mode: env.MODE,
});

export function getCreateIntentUrl() {
  return env.VITE_CREATE_INTENT_URL || "";
}
