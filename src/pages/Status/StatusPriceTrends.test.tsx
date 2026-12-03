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
        {
          date: "2026-11-27",
          averagePrice: 24,
          productCount: 23,
          averageQuantity: 32,
          quantityCount: 18,
        },
        {
          date: "2026-11-28",
          averagePrice: 25.2,
          productCount: 24,
          averageQuantity: 35.5,
          quantityCount: 20,
        },
      ],
    },
    {
      id: 2,
      slug: "fashion",
      name: "Fashion",
      productCount: 12,
      points: [
        {
          date: "2026-11-27",
          averagePrice: 80,
          productCount: 11,
          averageQuantity: 18,
          quantityCount: 9,
        },
        {
          date: "2026-11-28",
          averagePrice: 78,
          productCount: 12,
          averageQuantity: 16.5,
          quantityCount: 10,
        },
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

  it("keeps quantity points on the same historical date axis as price", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        ...payload,
        areas: [
          {
            ...payload.areas[0],
            points: [
              {
                ...payload.areas[0].points[0],
                averageQuantity: null,
                quantityCount: 0,
              },
              payload.areas[0].points[1],
            ],
          },
        ],
      }),
    });
    render(<StatusPriceTrends />);
    await screen.findByRole("button", {
      name: "Show price trend for Food & Drink",
    });

    fireEvent.click(screen.getByRole("button", { name: "Quantity" }));

    const chart = screen.getByRole("img", {
      name: /Daily average stock per listing: Food & Drink, 35\.5 units/,
    });
    expect(chart).toHaveTextContent("Nov 27");
    expect(chart.querySelector(".stsPriceLastPoint")).toHaveAttribute(
      "cx",
      "740",
    );
  });

  it("switches to the average quantity trend and uses quantity sample counts", async () => {
    render(<StatusPriceTrends />);
    await screen.findByRole("button", {
      name: "Show price trend for Food & Drink",
    });

    fireEvent.click(screen.getByRole("button", { name: "Quantity" }));

    const food = screen.getByRole("button", {
      name: "Show quantity trend for Food & Drink",
    });
    expect(food).toHaveAttribute("aria-pressed", "true");
    expect(screen.getAllByText("35.5 units / listing")).toHaveLength(2);
    expect(
      screen.getByRole("img", {
        name: /Daily average stock per listing: Food & Drink, 35\.5 units/,
      }),
    ).toBeVisible();
    expect(
      screen.getByText("20 active listings with recorded stock"),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Quantity" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("shows a daily price times quantity estimate and its sample count", async () => {
    render(<StatusPriceTrends />);
    await screen.findByRole("button", {
      name: "Show price trend for Food & Drink",
    });

    fireEvent.click(screen.getByRole("button", { name: "Price × Quantity" }));

    const food = screen.getByRole("button", {
      name: "Show price × quantity trend for Food & Drink",
    });
    expect(food).toHaveAttribute("aria-pressed", "true");
    expect(screen.getAllByText("894.60 USDC / listing")).toHaveLength(2);
    expect(
      screen.getByRole("img", {
        name: /Daily estimated price × quantity: Food & Drink, 894\.60 USDC \/ listing/,
      }),
    ).toBeVisible();
    expect(screen.getAllByText("+16.5%")).toHaveLength(2);
    expect(
      screen.getByText("20 active listings with recorded stock"),
    ).toBeVisible();
    expect(
      screen.getByText(
        "Estimate listing value by multiplying the daily average price by average stock per listing. Listings without recorded quantities are excluded.",
      ),
    ).toBeVisible();
  });

  it("shows an empty state when an area has no recorded quantities", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        ...payload,
        areas: [
          {
            ...payload.areas[0],
            points: payload.areas[0].points.map((point) => ({
              ...point,
              averageQuantity: null,
              quantityCount: 0,
            })),
          },
        ],
      }),
    });
    render(<StatusPriceTrends />);
    await screen.findByRole("button", {
      name: "Show price trend for Food & Drink",
    });

    fireEvent.click(screen.getByRole("button", { name: "Price × Quantity" }));

    expect(
      screen.getByText(
        "Quantity history is collected daily; check back after the first snapshot.",
      ),
    ).toBeVisible();
    expect(screen.queryByRole("img", { name: /Daily estimated/ })).toBeNull();
  });
});
