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
