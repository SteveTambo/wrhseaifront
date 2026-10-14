import fs from 'node:fs';
const path='C:/merchantwrhse/wrhseapi/controllers/multichain.controller.ts';
let text=fs.readFileSync(path,'utf8');
text=text.replace('export async function createEvmCheckout(req, res, injected = {}) {', `// Compare seats by product, including duplicate input lines aggregated into a snapshot.
const seatTerms = items => JSON.stringify((Array.isArray(items) ? items : []).flatMap(item =>
  Array.isArray(item?.seatIds) ? item.seatIds.map(seat => [Number(item.productId), String(seat)]) : []).sort());

export async function createEvmCheckout(req, res, injected = {}) {`);
text=text.replace('if (draft && draft.fingerprint !== fingerprint) rejectChangedAttempt();', `if (draft && draft.fingerprint !== fingerprint) {
    // Drafts issued before seat fingerprints existed still recover their original seats.
    // Never accept a legacy key merely because the quantities and amount match.
    const legacyFingerprint = createHash("sha256").update(JSON.stringify([lineItems.map(item => [Number(item.productId), item.quantity]),
      customer, walletAddress.toLowerCase(), paymentMethod, paymentChain])).digest("hex");
    if (draft.fingerprint !== legacyFingerprint || seatTerms((draft.snapshot as any)?.items) !== seatTerms(lineItems)) rejectChangedAttempt();
  }`);
fs.writeFileSync(path,text);
const tests='C:/merchantwrhse/wrhseapi/controllers/multichain.controller.test.ts';
text=fs.readFileSync(tests,'utf8').replace('import assert from "node:assert/strict";', 'import assert from "node:assert/strict";\nimport { createHash } from "node:crypto";');
text=text.replace('assert.equal(reservationCalls, 2, "reordering the same seats still recovers the original draft");', `assert.equal(reservationCalls, 2, "reordering the same seats still recovers the original draft");
  const [draft] = attempts.values();
  draft.fingerprint = createHash("sha256").update(JSON.stringify([req.lineItems.map(item => [Number(item.productId), item.quantity]),
    req.customer, req.walletAddress.toLowerCase(), req.paymentMethod, req.paymentChain])).digest("hex");
  await assert.rejects(createEvmCheckout({ body: req }, response(), deps), error => error.code === "CINEMA_SEAT_TAKEN");
  assert.equal(reservationCalls, 3, "pre-upgrade drafts recover their original seats");
  await assert.rejects(createEvmCheckout({ body: { ...req, lineItems: [{ productId: 1, quantity: 2, seatIds: ["B1", "B2"] }] } }, response(), deps), error => error.code === "CHECKOUT_ATTEMPT_CONFLICT");
  assert.equal(reservationCalls, 3, "legacy fingerprints cannot substitute other seats");`);
fs.writeFileSync(tests,text);
