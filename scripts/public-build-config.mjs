// Public Reown project ID used by production builds when no environment
// override is configured.
export const WALLETCONNECT_PROJECT_ID = "c799005e30e1c2ce1ea8abc541fe42ef";
export const ARC_PAYMENT_CONTRACT =
  "0xe165E70605b75f5bBAEDE15F0Cb17287e7FDaaaB";
export const ARC_QUOTE_AUTHORIZER =
  "0xb1B5DF820bcD61C9C351fd304291b612a45d30ff";
export const ARC_ESCROW_CONTRACT = "0xA7bD812105C5E883814237cDD6792E82D1Df647d";
export const ARC_ESCROW_QUOTE_AUTHORIZER =
  "0xb1B5DF820bcD61C9C351fd304291b612a45d30ff";

// Public production values keep clean CI builds independent of ignored local
// .env.production files. A checked-in production env file may override these.
export const PRODUCTION_ENV_DEFAULTS = {
  VITE_API_URL: "https://api.wrhse.top/api",
  VITE_CREATE_INTENT_URL:
    "https://api.wrhse.top/api/webthree/create-payment-intent",
  VITE_PAYMENTS_API_URL: "https://ivanaservertenant.onrender.com/api",
  VITE_SOLANA_CLUSTER: "devnet",
  VITE_SOLANA_ESCROW_CHECKOUT: "true",
  VITE_SOLANA_ESCROW_PROGRAM_ID: "5gGvmxVR8RXCD33o4MGbJzaoK8juXMqwH7krUGo6HibF",
  VITE_USDC_MINT_ADDRESS: "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU",
  VITE_HBX_MINT_ADDRESS: "CLcBGsHr13jCwBVPU9Pe5tzrjpR7m5axfYcuvMRKgdh8",
  VITE_PUBLIC_SITE_URL: "https://www.wrhse.top",
  VITE_USDC_TO_HBX_RATE: "200",
  VITE_EVM_CHECKOUT: "true",
  VITE_ARC_CHECKOUT: "true",
  VITE_ARC_ESCROW_CONTRACT: ARC_ESCROW_CONTRACT,
  VITE_ARC_ESCROW_QUOTE_AUTHORIZER: ARC_ESCROW_QUOTE_AUTHORIZER,
  VITE_CINEMA_SEATING: "true",
};
