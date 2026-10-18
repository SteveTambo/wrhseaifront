import { describe, expect, it } from "vitest";
import { createScanIds, SCAN_ID_REUSE_MS } from "./scanIds";

// Reusing a scan id tells the server "this is the same scan resent", which
// gets a guest admitted. So it must happen only for a retry of an attempt
// that got no answer, and never for a later scan of the same code.

function setup(): {
  ids: ReturnType<typeof createScanIds>;
  advance: (milliseconds: number) => number;
} {
  let t = 0;
  let n = 0;
  const ids = createScanIds({ now: () => t, newId: () => `id-${++n}` });
  return { ids, advance: (ms) => (t += ms) };
}

describe("scan ids", () => {
  it("reuses the id for a retry of an attempt that got no answer", () => {
    const { ids } = setup();
    const first = ids.begin("redeem:ABC");
    expect(ids.begin("redeem:ABC")).toBe(first);
  });

  it("gives a fresh id once the server has answered", () => {
    const { ids } = setup();
    const first = ids.begin("redeem:ABC");
    ids.settle("redeem:ABC");
    expect(ids.begin("redeem:ABC")).not.toBe(first);
  });

  it("stops reusing an unanswered id after the reuse window", () => {
    const { ids, advance } = setup();
    const first = ids.begin("redeem:ABC");
    advance(SCAN_ID_REUSE_MS + 1);
    expect(ids.begin("redeem:ABC")).not.toBe(first);
  });

  it("never shares an id between codes, or between redeem and collect", () => {
    const { ids } = setup();
    const a = ids.begin("redeem:ABC");
    expect(ids.begin("redeem:XYZ")).not.toBe(a);
    expect(ids.begin("collect:ABC")).not.toBe(a);
  });
});
