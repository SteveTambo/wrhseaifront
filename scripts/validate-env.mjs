// Checks frontend env vars before dev, build and serve. VITE_* values are
// inlined at build time, so a missing one would otherwise ship as the
// string "undefined" and only fail when a visitor hits it.
//
// Keep REQUIRED_VARS in step with requiredNames in src/config.ts, which is
// where the app reads them.
import { config } from "dotenv";
import {
  ARC_PAYMENT_CONTRACT,
  ARC_QUOTE_AUTHORIZER,
  WALLETCONNECT_PROJECT_ID,
} from "./public-build-config.mjs";

const mode = process.argv.includes("--mode=production")
  ? "production"
  : "development";
// Vite's own order, highest precedence first (dotenv keeps the first value).
const envFiles = [`.env.${mode}.local`, ".env.local", `.env.${mode}`, ".env"];

config({ path: envFiles });

// Label for messages.
const envFile = mode === "production" ? ".env.production" : ".env";

if (mode === "production") {
  process.env.VITE_ARC_CHECKOUT ||= "true";
  process.env.VITE_ARC_PAYMENT_CONTRACT ||= ARC_PAYMENT_CONTRACT;
  process.env.VITE_ARC_QUOTE_AUTHORIZER ||= ARC_QUOTE_AUTHORIZER;
}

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
if (
  mode === "production" &&
  process.env.VITE_EVM_CHECKOUT === "true" &&
  process.env.VITE_ARC_CHECKOUT === "true"
) {
  if (!isSet("VITE_WALLETCONNECT_PROJECT_ID"))
    process.env.VITE_WALLETCONNECT_PROJECT_ID = WALLETCONNECT_PROJECT_ID;
  REQUIRED_VARS.push(
    "VITE_WALLETCONNECT_PROJECT_ID",
    "VITE_ARC_PAYMENT_CONTRACT",
    "VITE_ARC_QUOTE_AUTHORIZER",
  );
}

// Optional:
//   - VITE_USDC_TO_HBX_RATE: unset disables $HBX (hbxAmount returns null).
//   - VITE_SENTRY_DSN: unset disables error reporting.
//   - VITE_EVM_CHECKOUT: "true" turns on the separate EVM (Base, Polygon) USDC checkout; off by default.
//   - VITE_ARC_CHECKOUT: "true" turns on the Arc atomic-router checkout; requires VITE_EVM_CHECKOUT.
const OPTIONAL_VARS = [
  "VITE_USDC_TO_HBX_RATE",
  "VITE_SENTRY_DSN",
  "VITE_EVM_CHECKOUT",
  "VITE_ARC_CHECKOUT",
  "VITE_WALLETCONNECT_PROJECT_ID",
  "VITE_ARC_PAYMENT_CONTRACT",
  "VITE_ARC_QUOTE_AUTHORIZER",
];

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
const mainnetMint = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const devnetMint = "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU";

// The cluster, the RPC and the USDC mint must all name the same network, or the wallet and the
// app disagree. Mainnet or devnet are both allowed (devnet is the test deployment).
if (!["mainnet", "devnet"].includes(cluster)) {
  console.error(
    `env validation (${envFile}): VITE_SOLANA_CLUSTER must be "mainnet" or "devnet".`,
  );
  process.exit(1);
}

if (!rpc.startsWith("https://")) {
  console.error(
    `env validation (${envFile}): VITE_SOLANA_RPC must be an HTTPS URL.`,
  );
  process.exit(1);
}

if (cluster === "mainnet" && /devnet|testnet/i.test(rpc)) {
  console.error(
    `env validation (${envFile}): VITE_SOLANA_CLUSTER=mainnet requires a mainnet HTTPS VITE_SOLANA_RPC URL.`,
  );
  process.exit(1);
}

if (cluster === "devnet" && /mainnet/i.test(rpc)) {
  console.error(
    `env validation (${envFile}): VITE_SOLANA_CLUSTER=devnet requires a devnet VITE_SOLANA_RPC URL.`,
  );
  process.exit(1);
}

const expectedMint = cluster === "mainnet" ? mainnetMint : devnetMint;
if (mint !== expectedMint) {
  console.error(
    `env validation (${envFile}): VITE_SOLANA_CLUSTER=${cluster} requires VITE_USDC_MINT_ADDRESS=${expectedMint}.`,
  );
  process.exit(1);
}

console.log(`env validation (${envFile}): OK`);
