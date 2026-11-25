import { spawn, execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdirSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const runFile = promisify(execFile);
const client = fileURLToPath(new URL("../", import.meta.url));
const api = path.resolve(client, "../wrhseapi");
const ivana = process.env.IVANA_REPO || "C:/Projects/ivanaservertenant";
const dashboard =
  process.env.IVANA_DASHBOARD_REPO ||
  "C:/DASHBOARDIVANA/ivanaueyetenantdashboard";
const local = path.resolve(client, ".local/multichain");
const pgBin = process.env.LOCAL_PG_BIN || "C:/Program Files/PostgreSQL/18/bin";
mkdirSync(local, { recursive: true });
const children = [];
let shuttingDown = false,
  pgStarted = false;
const pg = (tool, args) => {
  const executable = path.join(
    pgBin,
    `${tool}${process.platform === "win32" ? ".exe" : ""}`,
  );
  if (tool === "pg_ctl")
    return new Promise((resolve, reject) => {
      const child = spawn(executable, args, {
        windowsHide: true,
        stdio: "ignore",
      });
      child.once("error", reject);
      child.once("exit", (code) =>
        code === 0
          ? resolve({ stdout: "" })
          : reject(new Error(`pg_ctl returned ${code}`)),
      );
    });
  return runFile(executable, args, { windowsHide: true });
};
const stop = async () => {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) child.kill();
  if (pgStarted)
    await pg("pg_ctl", [
      "-D",
      path.join(local, "pg"),
      "-m",
      "fast",
      "stop",
    ]).catch(() => {});
};
process.once("SIGINT", () => void stop());
process.once("SIGTERM", () => void stop());
const start = (args, cwd, env) => {
  const child = spawn(process.execPath, args, {
    cwd,
    env: { ...process.env, ...env },
    windowsHide: true,
    stdio: "inherit",
  });
  children.push(child);
  child.once("exit", (code) => {
    if (!shuttingDown) {
      console.error(`Local component exited (${code}).`);
      void stop();
      process.exitCode = 1;
    }
  });
  return child;
};
const waitFor = async (url) => {
  for (let i = 0; i < 90; i++) {
    if (shuttingDown) throw new Error("Local stack stopped during startup.");
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      /* still starting */
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(`Local component did not start: ${url}`);
};
try {
  const pgData = path.join(local, "pg");
  if (!existsSync(path.join(pgData, "PG_VERSION"))) {
    await pg("initdb", [
      "-D",
      pgData,
      "-U",
      "wrhse_local",
      "-A",
      "trust",
      "--encoding=UTF8",
      "--locale=C",
    ]);
  }
  const status = await pg("pg_ctl", ["-D", pgData, "status"]).catch(() => null);
  if (!status) {
    await pg("pg_ctl", [
      "-D",
      pgData,
      "-l",
      path.join(local, "postgres.log"),
      "-o",
      "-p 55439 -h 127.0.0.1",
      "-w",
      "start",
    ]);
    pgStarted = true;
  }
  const connection =
    "postgresql://wrhse_local@127.0.0.1:55439/wrhse_multichain_test";
  const found = await pg("psql", [
    "-h",
    "127.0.0.1",
    "-p",
    "55439",
    "-U",
    "wrhse_local",
    "-d",
    "postgres",
    "-tAc",
    "SELECT 1 FROM pg_database WHERE datname='wrhse_multichain_test'",
  ]);
  if (!found.stdout.trim())
    await pg("createdb", [
      "-h",
      "127.0.0.1",
      "-p",
      "55439",
      "-U",
      "wrhse_local",
      "wrhse_multichain_test",
    ]);
  const secretsPath = path.join(local, "runtime.json");
  const secrets = existsSync(secretsPath)
    ? JSON.parse(readFileSync(secretsPath, "utf8"))
    : {
        JWT_SECRET_KEY: randomBytes(32).toString("hex"),
        CHECKOUT_SIGNING_KEY: randomBytes(32).toString("hex"),
        REWARD_EMAIL_HASH_SECRET: randomBytes(32).toString("hex"),
        SERVICE_API_TOKEN: randomBytes(32).toString("hex"),
        PAYMENT_KEY_ENCRYPTION_KEYS: JSON.stringify({
          local: randomBytes(32).toString("base64"),
        }),
      };
  if (!existsSync(secretsPath))
    writeFileSync(secretsPath, JSON.stringify(secrets));
  const env = {
    ...secrets,
    NODE_ENV: "development",
    DATABASE_URL: connection,
    DIRECT_DATABASE_URL: connection,
    CHECKOUT_SIGNING_MODE: "dedicated",
    PAYMENT_KEY_ACTIVE_KEY_ID: "local",
    IVANA_EVM_ENABLED: "true",
    PAYMENTS_API_URL: "http://127.0.0.1:1338/api",
    LOCAL_TENANT_KEY: "local_ivana_tenant_key_for_disposable_tests_only_2026",
    LOCAL_FIXTURE_PATH: path.join(local, "fixture.json"),
    CORS_ALLOW_LOCAL_DEV: "true",
    CLIENT_URL: "http://localhost:5173",
    RESEND_API_KEY: "",
    SENTRY_DSN: "",
    SELF_URL: "",
    RENDER_EXTERNAL_URL: "",
    WRHSE_IVANA_TENANT_API_KEY: "",
  };
  // All migration targets below are the explicit loopback test DB. No db push.
  const prismaCli = path.join(api, "node_modules/prisma/build/index.js");
  const migrate = await runFile(
    process.execPath,
    [prismaCli, "migrate", "deploy"],
    { cwd: api, env: { ...process.env, ...env }, windowsHide: true },
  );
  console.log(migrate.stdout);
  start(
    ["--import", "tsx", path.join(ivana, "evm/scripts/local.js")],
    path.join(ivana, "evm"),
    { NODE_ENV: "development" },
  );
  await waitFor("http://127.0.0.1:1338/health");
  start(
    [
      "--import",
      pathToFileURL(path.join(api, "node_modules/tsx/dist/loader.mjs")).href,
      path.join(api, "scripts/local-multichain.ts"),
    ],
    api,
    env,
  );
  await waitFor("http://127.0.0.1:1337/health");
  const frontEnv = {
    VITE_API_URL: "http://localhost:1337/api",
    VITE_CREATE_INTENT_URL:
      "http://localhost:1337/api/webthree/create-payment-intent",
    VITE_PAYMENTS_API_URL: "http://localhost:1338/api",
    VITE_PUBLIC_SITE_URL: "http://localhost:5173",
    VITE_SOLANA_CLUSTER: "devnet",
    VITE_SOLANA_RPC: "https://api.devnet.solana.com",
    VITE_SENTRY_DSN: "",
    VITE_LOCAL_EVM_WALLET: "true",
    VITE_EVM_CHECKOUT: "true",
    VITE_ARC_CHECKOUT: "true",
    VITE_LOCAL_ARC_PREVIEW: "true",
  };
  start(
    [
      path.join(client, "node_modules/vite/bin/vite.js"),
      "--host",
      "127.0.0.1",
      "--port",
      "5173",
      "--strictPort",
    ],
    client,
    frontEnv,
  );
  start(
    [
      path.join(dashboard, "node_modules/vite/bin/vite.js"),
      "--host",
      "127.0.0.1",
      "--port",
      "5174",
      "--strictPort",
    ],
    dashboard,
    {
      VITE_API_URL: "http://127.0.0.1:1338",
      VITE_DASHBOARD_API_KEY:
        "local_ivana_dashboard_key_for_disposable_tests_only_2026",
      VITE_TENANT_SLUG: "multichain-local",
      VITE_TENANT_API_KEY: "",
      VITE_SENTRY_DSN: "",
    },
  );
  await waitFor("http://127.0.0.1:5173");
  console.log(
    "Local multichain test stack ready. WRHSE: http://localhost:5173; IVANA: http://localhost:5174/chain-workspaces",
  );
  console.log(
    "Merchant test session: http://localhost:1337/api/local/session. All payment balances are local test funds.",
  );
} catch (error) {
  console.error(error.message);
  await stop();
  process.exitCode = 1;
}
