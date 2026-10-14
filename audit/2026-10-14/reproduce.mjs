// Local-only audit probes. All database and HTTP operations are replaced with fakes.
// Run from wrhseclient: node --import file:///C:/merchantwrhse/wrhseapi/node_modules/tsx/dist/loader.mjs audit/2026-10-14/reproduce.mjs
import assert from "node:assert/strict";
process.env.RESEND_API_KEY = "re_audit_fake";
process.env.PAYMENTS_API_URL = "https://payments.audit.invalid/api";
const { default: apiDb } =
  await import("file:///C:/merchantwrhse/wrhseapi/lib/prisma.ts");
const { reserveFeeIntent } =
  await import("file:///C:/merchantwrhse/wrhseapi/lib/feeIntentReservation.ts");
const { reconcileCinemaReservations } =
  await import("file:///C:/merchantwrhse/wrhseapi/lib/cinemaReservations.ts");

// Probe 1: one browser cancelling does not cancel the old intent for another browser.
let reserved = "old-intent";
const states = new Map([
  [
    "old-intent",
    {
      status: "created",
      expiresAt: new Date(Date.now() + 600000).toISOString(),
    },
  ],
]);
apiDb.feeIntentReservation = {
  findUnique: async () => ({ intentId: reserved }),
  updateMany: async ({ data }) => {
    reserved = data.intentId;
    return { count: 1 };
  },
};
const originalFetch = globalThis.fetch;
globalThis.fetch = async (url, options) => {
  assert.equal(
    options?.method ?? "GET",
    "GET",
    "No request cancels the old provider intent",
  );
  return new Response(JSON.stringify(states.get(String(url).split("/").pop())));
};
const replacement = await reserveFeeIntent({
  scope: "store-fee:audit:owner",
  fallbackKey: "browser",
  replaceIntentId: "old-intent",
  isApplied: async () => false,
  create: async () => {
    states.set("new-intent", {
      status: "created",
      expiresAt: new Date(Date.now() + 600000).toISOString(),
    });
    return { status: 201, data: { intentId: "new-intent" } };
  },
});
assert.equal(replacement.data.intentId, "new-intent");
assert.equal(states.get("old-intent").status, "created");
console.log(
  "CONFIRMED: replacement fee intent returned while old provider intent remains active.",
);
globalThis.fetch = originalFetch;

// Probe 2: the operator-refunded terminal state never frees cinema inventory.
const row = {
  key: "reservation",
  status: "HELD",
  intentId: "evm:8453:audit",
  reference: "wrhse:cinema:audit",
  tenantSlug: "audit",
  screeningId: "screen",
  quantity: 1,
  expiresAt: new Date(Date.now() - 600000),
  snapshot: { paymentChain: "evm:8453", amountCents: 1000 },
};
let transactions = 0;
const cinemaDb = {
  cinemaReservation: {
    findMany: async () => [row],
    updateMany: async ({ data }) => {
      Object.assign(row, data);
      return { count: 1 };
    },
  },
  checkoutSnapshot: { create: async ({ data }) => data },
  $transaction: async () => {
    transactions += 1;
    throw new Error("Unexpected release");
  },
};
await reconcileCinemaReservations({
  db: cinemaDb,
  getKey: async () => "fake",
  fetchImpl: async () =>
    new Response(
      JSON.stringify({
        intentId: row.intentId,
        merchantReference: row.reference,
        status: "refunded",
        safeToReplace: false,
      }),
    ),
});
assert.equal(row.status, "HELD");
assert.equal(transactions, 0);
console.log(
  "CONFIRMED: refunded EVM cinema payment remains HELD; no capacity release runs.",
);

// Probe 3: password recovery leaves an older unredeemed sign-in link valid.
const { default: ivanaDb } =
  await import("file:///C:/Projects/ivanaservertenant/lib/prisma.js");
const { hashToken, encryptSecret } =
  await import("file:///C:/Projects/ivanaservertenant/lib/secretCrypto.js");
const { resetPassword, verifyLogin } =
  await import("file:///C:/Projects/ivanaservertenant/controllers/tenantAuth.js");
const { findUserByToken } =
  await import("file:///C:/Projects/ivanaservertenant/lib/tenantAuth/tokens.js");
const user = {
  id: 1,
  email: "audit@example.invalid",
  confirmed: true,
  password: "old-hash",
  resetToken: hashToken("reset-link"),
  resetTokenExpiresAt: new Date(Date.now() + 600000),
  loginToken: hashToken("old-login-link"),
  loginTokenExpiresAt: new Date(Date.now() + 600000),
};
ivanaDb.user = {
  findFirst: async ({ where }) =>
    Object.entries(where).every(([k, v]) => user[k] === v) ? { ...user } : null,
  updateMany: async ({ where, data }) => {
    if (!Object.entries(where).every(([k, v]) => user[k] === v))
      return { count: 0 };
    Object.assign(user, data);
    return { count: 1 };
  },
};
let response;
const res = {
  status() {
    return this;
  },
  json(body) {
    response = body;
    return this;
  },
};
await resetPassword(
  { body: { token: "reset-link", password: "new-audit-password" } },
  res,
);
assert.equal(response.email, user.email);
assert.notEqual(user.password, "old-hash");
assert.equal(user.resetToken, null);
assert.equal((await findUserByToken("login", "old-login-link")).user.id, 1);
process.env.TENANT_SECRETS_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString(
  "base64",
);
ivanaDb.accountUserLink = {
  findFirst: async () => ({
    account: {
      id: 1,
      dashboardTokenEncrypted: encryptSecret("synthetic-dashboard-session"),
      tenantLinks: [
        {
          tenant: {
            id: 1,
            slug: "audit",
            name: "Audit",
            accountStatus: "active",
          },
        },
      ],
      dashboardLinks: [{ dashboard: { tokenStatus: "active" } }],
    },
  }),
};
await verifyLogin({ body: { token: "old-login-link" } }, res);
assert.equal(response.dashboardToken, "synthetic-dashboard-session");
console.log(
  "CONFIRMED: old unredeemed login link issues a dashboard session after successful password reset.",
);
await Promise.all([apiDb.$disconnect(), ivanaDb.$disconnect()]);
