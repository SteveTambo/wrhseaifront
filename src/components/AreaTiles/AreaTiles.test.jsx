import React from "react";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import AreaTiles from "./AreaTiles";

vi.mock("../../api/marketplaceApi", () => ({
  fetchAreas: vi.fn(),
}));

const client = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});

describe("AreaTiles", () => {
  it("leaves Beauty and Food for their dedicated post-trending showcases", async () => {
    client.setQueryData(
      ["areas"],
      [
        { id: 1, slug: "fashion", name: "Fashion" },
        { id: 2, slug: "beauty", name: "Beauty" },
        { id: 3, slug: "food", name: "Food" },
      ],
    );

    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <AreaTiles />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(
      await screen.findByRole("link", { name: "Fashion" }),
    ).toHaveAttribute("href", "/area/fashion");
    expect(
      screen.queryByRole("link", { name: "Beauty" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Food" }),
    ).not.toBeInTheDocument();
  });
});
