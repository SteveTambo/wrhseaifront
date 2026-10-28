// Regression coverage for two desktop layout bugs on the Analytics page:
//
// 1. Hero controls squeezing the title ("Know / what is / moving." wrapping
//    onto three cramped lines). The date-range group and the scope group
//    used to be two separate flex children of .analyticsHero, laid out
//    side by side with the title in one row. Three flex-shrink:0 groups
//    (range, scope, export) all competing for space with the title left
//    the title with almost no room, so it wrapped hard. The fix groups
//    range + scope into a single .analyticsControls column, so the hero
//    row only ever has three flex items (text, controls, export) and the
//    title gets its fair share of width.
//
// 2. Marketplace-mix legend wrapping character-by-character (each letter
//    of "Fashion" on its own line). The legend column had no minimum
//    width, so on a merchant-account view where the mix panel lands
//    around 300-360px wide, the donut (178px) plus its gap (24px) left
//    the legend column with only a sliver of space, and its
//    overflow-wrap: anywhere let it wrap between every character. The fix
//    gives the donut/legend row flex-wrap and the legend a real minimum
//    width, so the legend drops to its own row under the donut instead of
//    being crushed.
//
// Two layers of coverage, since jsdom does no real layout and can't
// measure an actual visual overflow or wrap:
//   1. A component test asserting the DOM structure each fix depends on
//      (range + scope grouped under one wrapper; the legend rendered with
//      its dedicated class).
//   2. A source-level test on Analytics.scss asserting the CSS rules that
//      actually prevent the squeeze/wrap (flex-direction on the controls
//      wrapper, flex-wrap + min-width on the donut layout/legend) are
//      present, so a future edit can't silently drop them while the
//      component test above still passes on jsdom's layout-free DOM.

import React from "react";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderWithQueryClient as render } from "../../test/renderWithQueryClient";
import Analytics from "./Analytics";
import type { fetchAnalyticsSummary } from "../../api/storeApi";
import type { fetchMyStoreProfile } from "../../api/storeProfileApi";
import type { saveTextFile } from "../../lib/saveTextFile";

// Throws when a lookup misses so the failure names the element.
function required<T extends Element>(el: T | null, what: string): T {
  if (!el) throw new Error(`Expected ${what} to exist`);
  return el;
}

const mockFetchAnalyticsSummary = vi.fn();
const mockFetchMyStoreProfile = vi.fn();
const mockSaveTextFile = vi.fn();

vi.mock("../../api/storeApi", () => ({
  fetchAnalyticsSummary: (...args: Parameters<typeof fetchAnalyticsSummary>) =>
    mockFetchAnalyticsSummary(...args),
}));

vi.mock("../../api/storeProfileApi", () => ({
  fetchMyStoreProfile: (...args: Parameters<typeof fetchMyStoreProfile>) =>
    mockFetchMyStoreProfile(...args),
}));

vi.mock("../../lib/saveTextFile", () => ({
  saveTextFile: (...args: Parameters<typeof saveTextFile>) =>
    mockSaveTextFile(...args),
}));

const SUMMARY = {
  range: { from: "2026-08-22", to: "2026-09-21" },
  summary: { sales: 1164, orders: 42, units: 58 },
  comparison: { previous: { sales: 900, orders: 30, units: 40 } },
  areas: [
    { slug: "fashion", name: "Fashion", sales: 977.76, units: 40, orders: 30 },
    {
      slug: "unassigned",
      name: "Unassigned",
      sales: 139.68,
      units: 10,
      orders: 8,
    },
    { slug: "events", name: "Events", sales: 46.56, units: 8, orders: 4 },
  ],
  products: [
    {
      productId: 12,
      title: '=Dangerous "product"',
      sales: 20,
      units: 2,
      orders: 1,
    },
  ],
  payments: [{ method: "Solana", sales: 1164, orders: 42 }],
  donations: { amount: 0, count: 0, average: 0 },
  events: [
    {
      productId: 31,
      title: "Opening night",
      eventDate: "2026-09-20T18:00:00.000Z",
      sold: 10,
      redeemed: 4,
      valid: 6,
    },
  ],
  timeline: [{ date: "2026-09-20", sales: 100, orders: 3 }],
};

describe("Analytics — hero controls layout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchAnalyticsSummary.mockResolvedValue(SUMMARY);
    mockFetchMyStoreProfile.mockResolvedValue({ createdAt: "2026-08-25" });
    mockSaveTextFile.mockResolvedValue("saved");
  });

  it("shows the API's message when analytics fail to load, not axios's", async () => {
    mockFetchAnalyticsSummary.mockRejectedValueOnce(
      Object.assign(new Error("Request failed with status code 500"), {
        response: { data: { message: "Analytics are unavailable." } },
      }),
    );
    render(<Analytics />);
    expect(
      await screen.findByText("Analytics are unavailable."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/status code 500/)).not.toBeInTheDocument();
  });

  it("retries a failed analytics request and shows the recovered result", async () => {
    const user = userEvent.setup();
    mockFetchAnalyticsSummary.mockRejectedValueOnce(
      Object.assign(new Error("Request failed with status code 500"), {
        response: { data: { message: "Analytics are unavailable." } },
      }),
    );
    render(<Analytics />);

    await user.click(
      await screen.findByRole("button", { name: "Retry analytics" }),
    );

    expect(
      await screen.findByRole("img", { name: "Sales trend" }),
    ).toBeInTheDocument();
    expect(mockFetchAnalyticsSummary).toHaveBeenLastCalledWith(30, "ALL");
  });

  it("groups the date-range and scope selectors into a single controls wrapper, leaving the hero with three flex children instead of four", async () => {
    render(<Analytics />);

    const rangeGroup = await screen.findByRole("group", {
      name: "Analytics date range",
    });
    const scopeGroup = screen.getByRole("group", { name: "Sales scope" });

    // Both selector groups must share one parent (.analyticsControls) so
    // the hero row treats them as a single flex item, not two independent
    // ones competing with the title for width.
    expect(rangeGroup.parentElement).toBe(scopeGroup.parentElement);
    expect(rangeGroup.parentElement).toHaveClass("analyticsControls");

    // That wrapper — not the individual groups — is the flex child of the
    // hero row.
    const hero = rangeGroup.closest(".analyticsHero");
    expect(rangeGroup.parentElement?.parentElement).toBe(hero);
  });

  it("wraps the hero title/copy in its own shrinkable block", async () => {
    render(<Analytics />);

    const heading = await screen.findByRole("heading", {
      name: "Know what is moving.",
    });
    const heroText = heading.closest(".analyticsHeroText");
    expect(heroText).not.toBeNull();
    expect(heroText?.closest(".analyticsHero")).not.toBeNull();
  });

  it("renders analytics sections and changes the requested period and scope", async () => {
    const user = userEvent.setup();
    render(<Analytics />);

    expect(
      await screen.findByRole("img", { name: "Sales trend" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Average order value")).toBeInTheDocument();
    expect(screen.getByText("Opening night")).toBeInTheDocument();
    expect(screen.getByText("Solana")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "7 days" }));
    await waitFor(() =>
      expect(mockFetchAnalyticsSummary).toHaveBeenLastCalledWith(7, "ALL"),
    );

    await user.click(screen.getByRole("button", { name: "Local" }));
    await waitFor(() =>
      expect(mockFetchAnalyticsSummary).toHaveBeenLastCalledWith(7, "LOCAL"),
    );
  });

  it("exports a CSV with spreadsheet formulas neutralized", async () => {
    const user = userEvent.setup();
    render(<Analytics />);

    await user.click(await screen.findByRole("button", { name: "Export CSV" }));

    await waitFor(() => expect(mockSaveTextFile).toHaveBeenCalledOnce());
    const [filename, csv, options] = mockSaveTextFile.mock.calls[0];
    expect(filename).toBe("wrhse-analytics-2026-08-22-to-2026-09-21.csv");
    expect(options).toEqual({ type: "text/csv" });
    expect(csv).toContain(`"'=Dangerous ""product"""`);
  });
});

describe("Analytics — marketplace-mix legend layout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchAnalyticsSummary.mockResolvedValue(SUMMARY);
    mockFetchMyStoreProfile.mockResolvedValue({ createdAt: "2026-08-25" });
  });

  it("renders each area name inside the dedicated legend wrapper the width-safety CSS targets", async () => {
    const { container } = render(<Analytics />);

    // "Fashion" also appears in the ranked-performance leaderboard further
    // down the page, so scope the lookup to the marketplace-mix panel.
    const mixPanel = await screen.findByText("Sales by marketplace area");
    const panel = required(
      mixPanel.closest<HTMLElement>(".analyticsPanel--mix"),
      "the marketplace mix panel",
    );

    const fashionLabel = within(panel).getByText("Fashion");
    const legend = required(
      fashionLabel.closest<HTMLElement>(".analyticsLegend"),
      "the Fashion legend item's legend",
    );
    expect(container.querySelectorAll(".analyticsLegendItem")).toHaveLength(3);

    // The donut and the legend must be siblings under the same wrapping
    // row, so the legend can drop below the donut instead of being
    // squeezed beside it.
    const layout = required(
      legend.closest<HTMLElement>(".analyticsDonutLayout"),
      "the donut layout",
    );
    expect(layout.querySelector(".analyticsDonut")).not.toBeNull();
  });

  it("keeps donut slices consistent with rounded legend percentages", async () => {
    mockFetchAnalyticsSummary.mockResolvedValueOnce({
      ...SUMMARY,
      areas: [
        { slug: "fashion", name: "Fashion", sales: 789, units: 0, orders: 0 },
        { slug: "events", name: "Events", sales: 198, units: 0, orders: 0 },
        {
          slug: "accessories",
          name: "Accessories",
          sales: 10,
          units: 0,
          orders: 0,
        },
        {
          slug: "unassigned",
          name: "Unassigned",
          sales: 3,
          units: 0,
          orders: 0,
        },
      ],
    });
    const { container } = render(<Analytics />);
    const mixPanel = await screen.findByText("Sales by marketplace area");
    const panel = required(
      mixPanel.closest<HTMLElement>(".analyticsPanel--mix"),
      "the marketplace mix panel",
    );

    expect(within(panel).getByText("79%")).toBeInTheDocument();
    expect(within(panel).getByText("20%")).toBeInTheDocument();
    expect(within(panel).getByText("1%")).toBeInTheDocument();
    expect(within(panel).getByText("0%")).toBeInTheDocument();
    expect(
      container.querySelectorAll(".analyticsDonutChart path"),
    ).toHaveLength(3);
    expect(
      container.querySelector(".analyticsDonutChart path")?.getAttribute("d"),
    ).toContain("A 48 48 0 1 1");
  });

  it("draws a complete donut when one area owns all sales", async () => {
    mockFetchAnalyticsSummary.mockResolvedValueOnce({
      ...SUMMARY,
      areas: [
        {
          slug: "fashion",
          name: "Fashion",
          sales: 1164,
          units: 58,
          orders: 42,
        },
      ],
    });
    const { container } = render(<Analytics />);
    await screen.findByText("Sales by marketplace area");

    const slice = container.querySelector(".analyticsDonutChart path");
    expect(slice).not.toBeNull();
    expect(slice?.getAttribute("d")).toContain(
      "A 48 48 0 1 1 50.000 98.000 A 48 48 0 1 1 50.000 2.000",
    );
  });

  it("shows the existing empty states when there are no sales records", async () => {
    mockFetchAnalyticsSummary.mockResolvedValueOnce({
      ...SUMMARY,
      areas: [],
      products: [],
      payments: [],
      events: [],
      timeline: [],
    });
    render(<Analytics />);

    expect(
      await screen.findByText(
        "Marketplace-area sales will appear here after your first order.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText("No marketplace-area sales to rank yet."),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Payment preferences will appear after your first sale.",
      ),
    ).toBeInTheDocument();
  });
});

// Extracts the full, brace-matched body of a top-level CSS/SCSS rule so
// nested blocks (media queries, &:hover, child selectors) don't confuse a
// naive regex into stopping at the first inner "}".
function extractRuleBody(source: string, selector: string) {
  const start = source.indexOf(selector);
  if (start === -1) return null;
  const openBrace = source.indexOf("{", start);
  if (openBrace === -1) return null;

  let depth = 0;
  for (let i = openBrace; i < source.length; i += 1) {
    if (source[i] === "{") depth += 1;
    if (source[i] === "}") {
      depth -= 1;
      if (depth === 0) {
        return source.slice(openBrace + 1, i);
      }
    }
  }
  return null;
}

describe("Analytics.scss — hero and marketplace-mix layout rules", () => {
  const scssPath = path.join(
    path.dirname(fileURLToPath(import.meta.url)),
    "Analytics.scss",
  );
  const css = fs.readFileSync(scssPath, "utf8");

  it("stacks the range and scope selectors in a column so they no longer compete with the title for horizontal space", () => {
    const body = extractRuleBody(css, ".analyticsControls {");
    expect(body).not.toBeNull();
    expect(body).toMatch(/flex-direction:\s*column/);
  });

  it("lets the hero title block shrink instead of forcing the controls to shrink first", () => {
    const body = extractRuleBody(css, ".analyticsHeroText {");
    expect(body).not.toBeNull();
    expect(body).toMatch(/min-width:\s*0/);
  });

  it("allows the donut/legend row to wrap so the legend isn't crushed beside the donut", () => {
    const body = extractRuleBody(css, ".analyticsDonutLayout {");
    expect(body).not.toBeNull();
    expect(body).toMatch(/flex-wrap:\s*wrap/);
  });

  it("gives the legend a real minimum width so labels stop wrapping character-by-character", () => {
    const body = extractRuleBody(css, ".analyticsLegend {");
    expect(body).not.toBeNull();
    expect(body).toMatch(/min-width:\s*160px/);
  });
});
