import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import "../../i18n";
import Status from "./Status";

vi.mock("./StatusPriceTrends", () => ({ default: () => null }));

type Incident = Record<string, unknown>;

const NOW = Date.parse("2026-10-20T12:00:00Z");

function incident(overrides: Incident = {}): Incident {
  return {
    code: "PAYMENTS_SERVICE_SLOW",
    severity: "degraded",
    message: "API sentence",
    since: "2026-10-20T11:50:00Z",
    lastSeen: "2026-10-20T11:59:00Z",
    count: 3,
    resolvedAt: null,
    ...overrides,
  };
}

function payload(
  wrhse: { state?: string; incidents?: Incident[] } = {},
  ivana: { state?: string; incidents?: Incident[] } = {},
) {
  return {
    generatedAt: "2026-10-20T11:59:50Z",
    wrhse: { state: "operational", incidents: [], ...wrhse },
    ivana: { state: "operational", incidents: [], ...ivana },
  };
}

const fetchMock = vi.fn();

function respondWith(body: unknown, ok = true) {
  fetchMock.mockResolvedValue({
    ok,
    status: ok ? 200 : 503,
    json: async () => body,
  });
}

function setVisibility(state: "visible" | "hidden") {
  Object.defineProperty(document, "visibilityState", {
    value: state,
    configurable: true,
  });
}

async function flush() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
}

async function renderStatus() {
  const view = render(<Status />);
  await flush();
  return view;
}

const nodeNamed = (name: string) =>
  screen.getByText(name, { selector: ".stsNodeName" }).closest("li")!;

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  vi.stubGlobal("fetch", fetchMock);
  setVisibility("visible");
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
  setVisibility("visible");
});

describe("Status page", () => {
  it("renders a stable skeleton before the request settles", () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    render(<Status />);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Checking our services…",
    );
    expect(nodeNamed("WRHSE")).toHaveAttribute("data-state", "loading");
    expect(nodeNamed("IVANA")).toHaveAttribute("data-state", "loading");
  });

  it("asks the API once, without credentials", async () => {
    respondWith(payload());
    await renderStatus();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toMatch(/\/status$/);
    expect(init.credentials).toBe("omit");
  });

  it.each([
    ["operational", "operational", "All systems operational"],
    ["degraded", "operational", "Some services are degraded"],
    ["operational", "degraded", "Some services are degraded"],
    ["outage", "operational", "Major outage"],
    ["degraded", "outage", "Major outage"],
    [
      "operational",
      "unknown",
      "WRHSE is running, but we cannot check payments",
    ],
  ])(
    "shows the banner and node colours for WRHSE %s and IVANA %s",
    async (wrhse, ivana, banner) => {
      respondWith(payload({ state: wrhse }, { state: ivana }));
      await renderStatus();
      expect(screen.getByRole("status")).toHaveTextContent(banner);
      expect(nodeNamed("WRHSE")).toHaveAttribute("data-state", wrhse);
      expect(nodeNamed("IVANA")).toHaveAttribute("data-state", ivana);
    },
  );

  it("animates the dashes only while the services are healthy", async () => {
    respondWith(payload({ state: "operational" }, { state: "outage" }));
    const { container } = await renderStatus();
    const links = Array.from(container.querySelectorAll(".stsLink")).map(
      (link) => link.getAttribute("data-state"),
    );
    // Buyer -> WRHSE healthy; WRHSE -> IVANA and IVANA -> Settlement are not.
    expect(links).toEqual(["operational", "outage", "outage"]);
  });
});

describe("Status incidents", () => {
  it("lists incidents with a translated message, time, count and severity", async () => {
    respondWith(
      payload(
        {
          state: "degraded",
          incidents: [incident({ resolvedAt: null })],
        },
        {
          state: "outage",
          incidents: [
            incident({
              code: "DATABASE_UNAVAILABLE",
              severity: "outage",
              count: 1,
              message: "Raw API sentence",
            }),
          ],
        },
      ),
    );
    await renderStatus();

    const wrhse = screen.getByRole("region", { name: "WRHSE" });
    expect(
      within(wrhse).getByText(
        "The payments service is slow to respond, so checkout may be delayed.",
      ),
    ).toBeInTheDocument();
    expect(within(wrhse).getByText("Since 10 minutes ago")).toBeInTheDocument();
    expect(within(wrhse).getByText("Reported 3 times")).toBeInTheDocument();
    expect(within(wrhse).getByText("Degraded")).toBeInTheDocument();
    expect(within(wrhse).queryByText("Recovered")).not.toBeInTheDocument();

    const ivana = screen.getByRole("region", { name: "IVANA" });
    expect(
      within(ivana).getByText(
        "Payments cannot be recorded right now because the database is not responding.",
      ),
    ).toBeInTheDocument();
    expect(within(ivana).getByText("Reported 1 time")).toBeInTheDocument();
    expect(within(ivana).getByText("Outage")).toBeInTheDocument();
  });

  it("marks resolved incidents as recovered and lists open ones first", async () => {
    respondWith(
      payload({
        incidents: [
          incident({
            code: "EMAIL_DELIVERY_FAILING",
            resolvedAt: "2026-10-20T11:58:00Z",
          }),
          incident({
            code: "SERVICE_RESTARTED",
            since: "2026-10-20T11:00:00Z",
          }),
        ],
      }),
    );
    await renderStatus();
    const wrhse = screen.getByRole("region", { name: "WRHSE" });
    const rows = within(wrhse).getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveAttribute("data-resolved", "false");
    expect(rows[1]).toHaveAttribute("data-resolved", "true");
    expect(within(rows[1]).getByText("Recovered")).toBeInTheDocument();
    expect(within(rows[0]).queryByText("Recovered")).not.toBeInTheDocument();
  });

  it("falls back to the API message for a code it does not know, as plain text", async () => {
    respondWith(
      payload({
        state: "degraded",
        incidents: [
          incident({
            code: "BRAND_NEW_CODE",
            message: "<img src=x onerror=alert(1)> Something new broke.",
          }),
        ],
      }),
    );
    const { container } = await renderStatus();
    expect(
      screen.getByText("<img src=x onerror=alert(1)> Something new broke."),
    ).toBeInTheDocument();
    expect(container.querySelector("img")).toBeNull();
  });

  it("does not show fields beyond code, severity, message, since, count and resolvedAt", async () => {
    respondWith(
      payload({
        state: "degraded",
        incidents: [incident({ internalHost: "db-7.internal", lastSeen: "x" })],
      }),
    );
    await renderStatus();
    expect(document.body).not.toHaveTextContent("db-7.internal");
  });

  it("shows the calm empty state when nothing is wrong", async () => {
    respondWith(payload());
    await renderStatus();
    expect(screen.getAllByText("No problems reported")).toHaveLength(2);
  });

  it.each([
    ["the request fails", () => fetchMock.mockRejectedValue(new Error("down"))],
    ["the API answers with an error", () => respondWith({}, false)],
    ["the answer is malformed", () => respondWith({ wrhse: 1 })],
  ])("says it cannot check when %s", async (_label, arrange) => {
    arrange();
    await renderStatus();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Cannot check right now",
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "our API is unreachable",
    );
    expect(nodeNamed("WRHSE")).toHaveAttribute("data-state", "unknown");
    expect(nodeNamed("IVANA")).toHaveAttribute("data-state", "unknown");
    expect(
      screen.getAllByText("Unknown", { selector: ".stsNodeState" }),
    ).toHaveLength(2);
  });

  it("lets the visitor try again after a failure", async () => {
    fetchMock.mockRejectedValueOnce(new Error("down"));
    await renderStatus();
    respondWith(payload());
    await act(async () => {
      screen.getByRole("button", { name: "Try again" }).click();
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByRole("status")).toHaveTextContent(
      "All systems operational",
    );
  });
});

describe("Status polling", () => {
  it("refreshes every 60 seconds while the tab is visible", async () => {
    respondWith(payload());
    await renderStatus();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("makes no requests while the tab is hidden and refetches when it is visible and stale", async () => {
    respondWith(payload());
    await renderStatus();
    setVisibility("hidden");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5 * 60_000);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    setVisibility("visible");
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not refetch on becoming visible when the data is fresh", async () => {
    respondWith(payload());
    await renderStatus();
    setVisibility("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    setVisibility("visible");
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("waits for the tab to become visible before the first request", async () => {
    setVisibility("hidden");
    respondWith(payload());
    await renderStatus();
    expect(fetchMock).not.toHaveBeenCalled();
    setVisibility("visible");
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("aborts the request and stops polling on unmount", async () => {
    let signal: AbortSignal | undefined;
    fetchMock.mockImplementation((_url: string, init: RequestInit) => {
      signal = init.signal ?? undefined;
      return new Promise(() => {});
    });
    const { unmount } = await renderStatus();
    expect(signal?.aborted).toBe(false);
    unmount();
    expect(signal?.aborted).toBe(true);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5 * 60_000);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
