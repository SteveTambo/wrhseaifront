import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import AreaStoreShelf from "./AreaStoreShelf";

describe("AreaStoreShelf", () => {
  it("eagerly loads the first store logo and defers the rest", () => {
    const { container } = render(
      <MemoryRouter>
        <AreaStoreShelf
          buyerCountry="KE"
          storesQuery={{ isPending: false }}
          stores={[
            {
              id: 1,
              tenantSlug: "without-logo",
              name: "No Logo",
            },
            {
              id: 2,
              tenantSlug: "first-logo",
              name: "First Logo",
              logoUrl: "https://example.test/first.png",
            },
            {
              id: 3,
              tenantSlug: "next-logo",
              name: "Next Logo",
              logoUrl: "https://example.test/next.png",
            },
          ]}
          storeScrollerRef={null}
          onScrollStores={() => {}}
        />
      </MemoryRouter>,
    );

    const images = container.querySelectorAll(".areaStoreCard img");
    expect(images).toHaveLength(2);
    expect(images[0]).toHaveAttribute("loading", "eager");
    expect(images[0]).toHaveAttribute("fetchpriority", "high");
    expect(images[1]).toHaveAttribute("loading", "lazy");
    expect(images[1]).toHaveAttribute("fetchpriority", "auto");
  });
});
