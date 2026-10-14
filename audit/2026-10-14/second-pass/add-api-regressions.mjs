import fs from 'node:fs';
const root='C:/merchantwrhse/wrhseapi/';
const controllerTests=root+'controllers/multichain.controller.test.ts';
fs.appendFileSync(controllerTests, `

test("changed seat selections cannot reuse an EVM draft even after reservation was refused", async () => {
  const attempts = new Map();
  let reservationCalls = 0, engineCreates = 0;
  const req = { ...input, cinemaCheckout: true, lineItems: [{ productId: 1, quantity: 2, seatIds: ["A1", "A2"] }] };
  const deps = {
    loadAttempt: async key => attempts.get(key),
    saveAttempt: async data => { attempts.set(data.key, data); return data; },
    buildCheckoutLineItems: async () => ({ ...catalog, snapshotItems: [{ ...catalog.snapshotItems[0], admissionKind: "CINEMA", quantity: 2, seatIds: ["A1", "A2"] }] }),
    saveCheckoutSnapshot: async () => {},
    call: async (_tenant, method) => { if (method === "GET") return { chains: [{ chain: "evm:8453", ready: true, enabled: true }] }; engineCreates++; throw new Error("No provider intent should be created"); },
    reserveCinemaCheckout: async () => { reservationCalls++; throw Object.assign(new Error("Seats taken"), { code: "CINEMA_SEAT_TAKEN" }); },
  };
  await assert.rejects(createEvmCheckout({ body: req }, response(), deps), error => error.code === "CINEMA_SEAT_TAKEN");
  await assert.rejects(createEvmCheckout({ body: { ...req, lineItems: [{ productId: 1, quantity: 2, seatIds: ["B1", "B2"] }] } }, response(), deps), error => error.code === "CHECKOUT_ATTEMPT_CONFLICT");
  assert.equal(reservationCalls, 1, "changed seats are refused before reservation");
  assert.equal(engineCreates, 0);
  await assert.rejects(createEvmCheckout({ body: { ...req, lineItems: [{ productId: 1, quantity: 2, seatIds: ["A2", "A1"] }] } }, response(), deps), error => error.code === "CINEMA_SEAT_TAKEN");
  assert.equal(reservationCalls, 2, "reordering the same seats still recovers the original draft");
});
`);
const cinemaTests=root+'lib/cinema.test.ts';
let text=fs.readFileSync(cinemaTests,'utf8').replace('reserveCinemaCheckout, bindCinemaIntent, consumeCinemaReservation,', 'reserveCinemaCheckout, loadCinemaDraft, bindCinemaIntent, consumeCinemaReservation,');
text += `

test("only an authoritatively released cinema draft allows the browser to discard its key", async () => {
  process.env.CINEMA_SALES_ENABLED = "true";
  const state = database();
  await reserveCinemaCheckout(body, snapshot, {}, "ref", state.db);
  const changed = { ...body, cinemaCheckout: true, customer: { name: "Other buyer" } };
  await assert.rejects(loadCinemaDraft(changed, state.db), error => error.code === "CINEMA_ATTEMPT_CONFLICT" && error.details === undefined);
  state.row.status = "RELEASED";
  const released = error => error.code === "CINEMA_ATTEMPT_CONFLICT" && error.details?.inventoryReleased === true;
  await assert.rejects(loadCinemaDraft({ ...body, cinemaCheckout: true }, state.db), released);
  await assert.rejects(reserveCinemaCheckout(body, snapshot, {}, "ref", state.db), released);
  delete process.env.CINEMA_SALES_ENABLED;
});
`;
fs.writeFileSync(cinemaTests,text);
