import { beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import CustomerWorkspaceWhatsNew from "./CustomerWorkspaceWhatsNew";

const mocks = vi.hoisted(() => ({
  translate: (key: string) => key,
  fetchMarketplaceInsights: vi.fn(),
}));

vi.mock("../../api/marketplaceApi", () => ({
  fetchMarketplaceInsights: mocks.fetchMarketplaceInsights,
}));

vi.mock("../../i18n", () => ({
  default: { t: mocks.translate },
  useTranslation: () => ({ t: mocks.translate }),
}));

vi.mock("../../i18n/lazy", () => ({ default: {} }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.fetchMarketplaceInsights.mockResolvedValue({
    areas: [
      {
        name: "Nairobi",
        leaderboard: ["Alpha Market", "Beta Store"],
        marketShare: [
          { name: "Alpha Market", band: "STRONG" },
          { name: "Beta Store", band: "PRESENT" },
        ],
      },
    ],
  });
});

it("shows area store leaders and qualitative share without business figures", async () => {
  const { container } = render(<CustomerWorkspaceWhatsNew />);

  expect(await screen.findAllByText("Nairobi")).toHaveLength(3);
  const leaderboard = screen.getByRole("region", {
    name: "customerWorkspace.areaLeaderboardTitle",
  });
  expect(
    within(leaderboard)
      .getByText("Alpha Market")
      .closest(".customerWhatsNewLeaderSpotlight"),
  ).toBeTruthy();
  expect(
    within(leaderboard)
      .getByText("Beta Store")
      .closest(".customerWhatsNewStoreCloud"),
  ).toBeTruthy();
  expect(container.querySelector(".customerWhatsNewShareSection")).toBeTruthy();
  expect(
    screen.getAllByText("customerWorkspace.marketShareStrong").length,
  ).toBeGreaterThan(0);
  expect(container.textContent).not.toMatch(/[$%]|\b\d+\b/);
  expect(mocks.fetchMarketplaceInsights).toHaveBeenCalledWith(
    expect.objectContaining({ signal: expect.any(AbortSignal) }),
  );
});

it("shows a skeleton instead of a text placeholder while loading", () => {
  mocks.fetchMarketplaceInsights.mockReturnValue(new Promise(() => {}));

  const { container } = render(<CustomerWorkspaceWhatsNew />);

  expect(container.querySelector(".customerWhatsNewSkeleton")).toBeTruthy();
  expect(
    screen.getByRole("status", {
      name: "customerWorkspace.marketplaceInsightsLoading",
    }),
  ).toBeTruthy();
  expect(
    screen.queryByText("customerWorkspace.marketplaceInsightsLoading"),
  ).toBeNull();
});

it("offers retry when marketplace insights fail to load", async () => {
  mocks.fetchMarketplaceInsights
    .mockRejectedValueOnce(new Error("network error"))
    .mockResolvedValueOnce({ areas: [] });

  render(<CustomerWorkspaceWhatsNew />);

  expect(
    await screen.findByText("customerWorkspace.marketplaceInsightsLoadError"),
  ).toBeTruthy();
  fireEvent.click(
    screen.getByRole("button", { name: "customerWorkspace.retry" }),
  );
  expect(
    await screen.findByText("customerWorkspace.marketplaceInsightsEmptyTitle"),
  ).toBeTruthy();
});
