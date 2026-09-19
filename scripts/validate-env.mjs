// scripts/validate-env.mjs
//
// Frontend-config env validation, run before dev/build/serve — mirrors the
// payment backend's own fail-fast startup pattern (see the
// payment-hardening assessment: ivanaservertenant's app.js/validateEnv.js
// validate required vars before booting, rather than letting a bad deploy
// "start" and fail later at first payment).
//
// Every VITE_* value here is inlined into the shipped JS bundle at BUILD
// time, not read at request time — so the moment that actually matters is
// `vite build`, not the server starting up. A missing VITE_API_URL today
// just becomes the string "undefined" baked into every hashed JS chunk,
// and the failure doesn't surface until a real storefront visitor's
// product-list request goes to "undefined/products". Catching it here,
// before the build even runs, is what makes that a build failure instead
// of a silent production bug.
//
// The list below is deliberately only the VITE_* values src/ actually
// reads via import.meta.env.VITE_* — confirmed by grepping the codebase,
// not copied from .env.example, since .env.example also lists optional
// feature-flag-style vars (the $HBX conversion rate, Sentry) that are
// meant to be unset in some environments. Re-run that grep before editing
// this list:
//
//   grep -rn "import\.meta\.env\.VITE_" src | grep -oE "VITE_[A-Z0-9_]+" | sort -u
//
import { config } from "dotenv";

const mode = process.argv.includes("--mode=production")
  ? "production"
  : "development";
const envFile = mode === "production" ? ".env.production" : ".env";

config({ path: envFile });

const REQUIRED_VARS = [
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

// Optional by design, not an oversight:
//   - VITE_USDC_TO_HBX_RATE: unset turns off $HBX display/checkout
//     entirely — see src/lib/orderTotals.js (hbxAmount returns null).
//   - VITE_SENTRY_DSN: unset makes error reporting a no-op — see
//     src/lib/errorTracking.js. Correct default for local dev.
// Listed here so a missing one is a deliberate, visible choice rather than
// a silent gap in this file.
const OPTIONAL_VARS = ["VITE_USDC_TO_HBX_RATE", "VITE_SENTRY_DSN"];

function isSet(key) {
  const value = process.env[key];
  return value !== undefined && String(value).trim() !== "";
}

const missing = REQUIRED_VARS.filter((key) => !isSet(key));

if (missing.length > 0) {
  console.error(
    `\nenv validation failed (${envFile}): missing required variable(s):\n`,
  );
  for (const key of missing) console.error(`  - ${key}`);
  console.error(`\nSee .env.example for what each one should be set to.\n`);
  process.exit(1);
}

const unset = OPTIONAL_VARS.filter((key) => !isSet(key));
if (unset.length > 0) {
  console.log(
    `env validation (${envFile}): optional var(s) unset, feature disabled: ${unset.join(", ")}`,
  );
}

const cluster = String(process.env.VITE_SOLANA_CLUSTER || "")
  .trim()
  .toLowerCase();
const rpc = String(process.env.VITE_SOLANA_RPC || "").trim();
const mint = String(process.env.VITE_USDC_MINT_ADDRESS || "").trim();
const devnetRpc = "https://api.devnet.solana.com";
const mainnetRpc = "https://api.mainnet-beta.solana.com";
const devnetMint = "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU";
const mainnetMint = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

if (!"devnet mainnet".split(" ").includes(cluster)) {
  console.error(
    `env validation (${envFile}): VITE_SOLANA_CLUSTER must be either "devnet" or "mainnet".`,
  );
  process.exit(1);
}

if (cluster === "devnet" && rpc !== devnetRpc) {
  console.error(
    `env validation (${envFile}): VITE_SOLANA_CLUSTER=devnet requires VITE_SOLANA_RPC=${devnetRpc}.`,
  );
  process.exit(1);
}
if (cluster === "mainnet" && rpc !== mainnetRpc) {
  console.error(
    `env validation (${envFile}): VITE_SOLANA_CLUSTER=mainnet requires VITE_SOLANA_RPC=${mainnetRpc}.`,
  );
  process.exit(1);
}

if (cluster === "devnet" && mint !== devnetMint) {
  console.error(
    `env validation (${envFile}): VITE_SOLANA_CLUSTER=devnet requires VITE_USDC_MINT_ADDRESS=${devnetMint}.`,
  );
  process.exit(1);
}
if (cluster === "mainnet" && mint !== mainnetMint) {
  console.error(
    `env validation (${envFile}): VITE_SOLANA_CLUSTER=mainnet requires VITE_USDC_MINT_ADDRESS=${mainnetMint}.`,
  );
  process.exit(1);
}

console.log(`env validation (${envFile}): OK`);
