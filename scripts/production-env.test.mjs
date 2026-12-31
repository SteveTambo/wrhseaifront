import test, { afterEach } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadProductionEnv } from "./production-env.mjs";

let root;

afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true });
  root = undefined;
});

test("production settings ignore local development overrides", () => {
  root = mkdtempSync(join(tmpdir(), "wrhse-production-env-"));
  writeFileSync(
    join(root, ".env.production"),
    "VITE_API_URL=https://api.example.test/api\nVITE_SOLANA_CLUSTER=mainnet\n",
  );
  writeFileSync(
    join(root, ".env.local"),
    "VITE_API_URL=http://127.0.0.1:1337/api\nVITE_SOLANA_CLUSTER=devnet\n",
  );
  writeFileSync(
    join(root, ".env.production.local"),
    "VITE_API_URL=http://localhost:1337/api\n",
  );
  writeFileSync(
    join(root, ".env.development.local"),
    "VITE_API_URL=http://localhost:1337/api\n",
  );

  assert.equal(
    loadProductionEnv(root, {}).VITE_API_URL,
    "https://api.example.test/api",
  );
  assert.equal(loadProductionEnv(root, {}).VITE_SOLANA_CLUSTER, "mainnet");
});

test("local shell values cannot override production payment settings", () => {
  root = mkdtempSync(join(tmpdir(), "wrhse-production-env-"));
  writeFileSync(
    join(root, ".env.production"),
    "VITE_API_URL=https://api.example.test/api\n",
  );

  assert.equal(
    loadProductionEnv(root, {
      VITE_API_URL: "http://127.0.0.1:1337/api",
    }).VITE_API_URL,
    "https://api.example.test/api",
  );
});

test("explicit release environment values take precedence", () => {
  root = mkdtempSync(join(tmpdir(), "wrhse-production-env-"));
  writeFileSync(
    join(root, ".env.production"),
    "VITE_API_URL=https://api.example.test/api\n",
  );

  assert.equal(
    loadProductionEnv(root, {
      WRHSE_PRODUCTION_CONFIG_OVERRIDES: "true",
      VITE_API_URL: "https://release.example.test/api",
    }).VITE_API_URL,
    "https://release.example.test/api",
  );
});

test("clean production builds use checked-in public configuration defaults", () => {
  root = mkdtempSync(join(tmpdir(), "wrhse-production-env-"));

  assert.deepEqual(loadProductionEnv(root, {}), {
    VITE_API_URL: "https://api.wrhse.top/api",
    VITE_CREATE_INTENT_URL:
      "https://api.wrhse.top/api/webthree/create-payment-intent",
    VITE_PAYMENTS_API_URL: "https://ivanaservertenant.onrender.com/api",
    VITE_SOLANA_CLUSTER: "devnet",
    VITE_SOLANA_ESCROW_CHECKOUT: "true",
    VITE_SOLANA_ESCROW_PROGRAM_ID:
      "5gGvmxVR8RXCD33o4MGbJzaoK8juXMqwH7krUGo6HibF",
    VITE_USDC_MINT_ADDRESS: "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU",
    VITE_HBX_MINT_ADDRESS: "CLcBGsHr13jCwBVPU9Pe5tzrjpR7m5axfYcuvMRKgdh8",
    VITE_PUBLIC_SITE_URL: "https://www.wrhse.top",
    VITE_USDC_TO_HBX_RATE: "200",
    VITE_EVM_CHECKOUT: "true",
    VITE_ARC_CHECKOUT: "true",
    VITE_ARC_ESCROW_CONTRACT: "0xA7bD812105C5E883814237cDD6792E82D1Df647d",
    VITE_ARC_ESCROW_QUOTE_AUTHORIZER:
      "0xb1B5DF820bcD61C9C351fd304291b612a45d30ff",
    VITE_CINEMA_SEATING: "true",
  });
});

test("Cloudflare build variables override defaults without importing secrets", () => {
  root = mkdtempSync(join(tmpdir(), "wrhse-production-env-"));

  const env = loadProductionEnv(root, {
    CF_PAGES: "1",
    VITE_API_URL: "https://cloudflare.example.test/api",
    PRIVATE_BUILD_TOKEN: "not-for-the-client",
  });

  assert.equal(env.VITE_API_URL, "https://cloudflare.example.test/api");
  assert.equal(env.PRIVATE_BUILD_TOKEN, undefined);
});
