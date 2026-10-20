import { describe, expect, it } from "vitest";
import type { StatusResponse } from "../../api/statusApi";
import type { StatusPhase } from "./statusModel";
import { STATUS_TILES, tileState } from "./statusTiles";

const tile = (id: string) => {
  const found = STATUS_TILES.find((item) => item.id === id);
  if (!found) throw new Error(`no tile ${id}`);
  return found;
};

const incident = (
  code: string,
  severity: "degraded" | "outage",
  resolvedAt: string | null = null,
) => ({
  code,
  severity,
  message: "text",
  since: "2026-10-20T10:00:00.000Z",
  count: 1,
  resolvedAt,
});

const ready = (data: Partial<StatusResponse>): StatusPhase => ({
  kind: "ready",
  fetchedAt: Date.now(),
  data: {
    generatedAt: "2026-10-20T10:00:00.000Z",
    wrhse: { state: "operational", incidents: [] },
    ivana: { state: "operational", incidents: [] },
    ...data,
  } as StatusResponse,
});

describe("tileState", () => {
  it("is loading while the request runs and unknown when it failed", () => {
    expect(tileState(tile("db"), { kind: "loading" })).toBe("loading");
    expect(tileState(tile("db"), { kind: "error" })).toBe("unknown");
  });

  it("is operational when the service reports nothing for it", () => {
    expect(tileState(tile("db"), ready({}))).toBe("operational");
  });

  it("turns only the tiles whose codes are open incidents", () => {
    const phase = ready({
      wrhse: {
        state: "degraded",
        incidents: [incident("CHECKOUT_HOLDS_STALLED", "degraded")],
      },
    });
    expect(tileState(tile("holds"), phase)).toBe("degraded");
    expect(tileState(tile("db"), phase)).toBe("operational");
    expect(tileState(tile("email"), phase)).toBe("operational");
  });

  it("uses the service the code belongs to, since both have a database code", () => {
    const phase = ready({
      ivana: {
        state: "outage",
        incidents: [incident("DATABASE_UNAVAILABLE", "outage")],
      },
    });
    expect(tileState(tile("idb"), phase)).toBe("outage");
    expect(tileState(tile("db"), phase)).toBe("operational");
  });

  it("ignores recovered incidents and takes the worst of several", () => {
    const recovered = ready({
      wrhse: {
        state: "operational",
        incidents: [
          incident(
            "EMAIL_DELIVERY_FAILING",
            "degraded",
            "2026-10-20T10:30:00.000Z",
          ),
        ],
      },
    });
    expect(tileState(tile("email"), recovered)).toBe("operational");

    const both = ready({
      ivana: {
        state: "outage",
        incidents: [
          incident("SOLANA_NETWORK_SLOW", "degraded"),
          incident("SOLANA_NETWORK_UNAVAILABLE", "outage"),
        ],
      },
    });
    expect(tileState(tile("solana"), both)).toBe("outage");
  });

  it("shows unknown for a service whose status cannot be read", () => {
    const phase = ready({ ivana: { state: "unknown", incidents: [] } });
    expect(tileState(tile("settle"), phase)).toBe("unknown");
    expect(tileState(tile("db"), phase)).toBe("operational");
  });
});
