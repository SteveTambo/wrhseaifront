import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import "../../i18n";
import "../../i18n/lazy";
import StatusPriceTrends from "./StatusPriceTrends";

const fetchMock = vi.fn();

const payload = {
  generatedAt: "2026-11-29T12:00:00Z",
  currency: "USDC",
  areas: [
    {
      id: 1,
      slug: "food-drink",
      name: "Food & Drink",
      productCount: 24,
      points: [
        { date: "2026-11-27", averagePrice: 24, productCount: 23 },
        { date: "2026-11-28", averagePrice: 25.2, productCount: 24 },
      ],
    },
    {
      id: 2,
      slug: "fashion",
      name: "Fashion",
      productCount: 12,
      points: [
        { date: "2026-11-27", averagePrice: 80, productCount: 11 },
        { date: "2026-11-28", averagePrice: 78, productCount: 12 },
      ],
    },
  ],
};

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => payload,
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

describe("Status price trends", () => {
  it("shows area averages, daily chart, and switches the selected area", async () => {
    render(<StatusPriceTrends />);

    const food = await screen.findByRole("button", {
      name: "Show price trend for Food & Drink",
    });
    expect(food).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("img", { name: /Food & Drink/ })).toBeVisible();
    expect(screen.getAllByText("25.20 USDC")).toHaveLength(2);

    const fashion = screen.getByRole("button", {
      name: "Show price trend for Fashion",
    });
    fireEvent.click(fashion);
    expect(fashion).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("img", { name: /Fashion/ })).toBeVisible();
  });

  it("loads the selected daily range", async () => {
    render(<StatusPriceTrends />);
    await screen.findByRole("button", {
      name: "Show price trend for Food & Drink",
    });

    fireEvent.click(screen.getByRole("button", { name: "90 days" }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(String(fetchMock.mock.calls[1][0])).toMatch(/days=90$/);
    });
  });
});
