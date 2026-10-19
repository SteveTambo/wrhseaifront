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
  it("leaves spotlight areas for their dedicated post-trending showcases", async () => {
    client.setQueryData(
      ["areas"],
      [
        {
          id: 1,
          slug: "accessories",
          name: "Accessories",
          imageUrl:
            "https://res.cloudinary.com/demo/image/upload/v1/areas/accessories.jpg",
        },
        {
          id: 2,
          slug: "fashion",
          name: "Fashion",
          imageUrl: "/img/tile-fashion-wrhse.webp",
        },
        {
          id: 3,
          slug: "merchandise",
          name: "Merchandise",
          imageUrl: "/img/tile-merchandise-wrhse.webp",
        },
        { id: 4, slug: "beauty", name: "Beauty" },
        { id: 5, slug: "food", name: "Food" },
        { id: 6, slug: "books-and-comics", name: "Books and Comics" },
        {
          id: 7,
          slug: "wholesale-and-supplies",
          name: "Wholesale and Supplies",
          imageUrl: "/img/tile-wholesale-supplies.webp",
        },
      ],
    );

    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <AreaTiles />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const accessories = await screen.findByRole("link", {
      name: "Accessories",
    });
    expect(accessories).toHaveAttribute("href", "/area/accessories");
    const image = accessories.querySelector("img");
    expect(image).not.toBeNull();
    if (!image) throw new Error("Fashion tile image was not rendered");
    expect(image).toHaveAttribute("loading", "lazy");
    expect(image).toHaveAttribute("decoding", "async");
    expect(image).toHaveAttribute(
      "src",
      "https://res.cloudinary.com/demo/image/upload/w_800,q_auto,f_auto/v1/areas/accessories.jpg",
    );
    expect(image.getAttribute("srcset")).toContain("w_400");
    expect(image.getAttribute("srcset")).toContain("w_800");
    expect(image).toHaveAttribute(
      "sizes",
      "(max-width: 549px) calc(100vw - 20px), (max-width: 809px) calc((100vw - 30px) / 2), 400px",
    );
    const wholesale = await screen.findByRole("link", {
      name: "Wholesale and Supplies",
    });
    const fashion = await screen.findByRole("link", { name: "Fashion" });
    const merchandise = await screen.findByRole("link", {
      name: "Merchandise",
    });
    expect(fashion.querySelector("img")).toHaveAttribute(
      "src",
      "/img/tile-fashion-wrhse.webp",
    );
    expect(merchandise.querySelector("img")).toHaveAttribute(
      "src",
      "/img/tile-merchandise-wrhse.webp",
    );
    expect(wholesale.querySelector("img")).toHaveAttribute(
      "src",
      "/img/tile-wholesale-supplies.webp",
    );
    expect(
      screen.queryByRole("link", { name: "Beauty" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Food" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Books and Comics" }),
    ).not.toBeInTheDocument();
  });
});
