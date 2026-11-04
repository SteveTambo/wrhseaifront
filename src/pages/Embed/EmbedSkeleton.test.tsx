import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { EmbedProductSkeleton, EmbedStoreSkeleton } from "./EmbedSkeleton";

describe("embed loading skeletons", () => {
  it("shows a named product skeleton without visible loading copy", () => {
    const { container, getByRole } = render(
      <EmbedProductSkeleton label="Loading product" />,
    );

    expect(getByRole("status")).toHaveAttribute(
      "aria-label",
      "Loading product",
    );
    expect(container.textContent).not.toContain("Loading product");
    expect(
      container.querySelectorAll(".react-loading-skeleton").length,
    ).toBeGreaterThan(0);
  });

  it("shows a named store skeleton without visible loading copy", () => {
    const { container, getByRole } = render(
      <EmbedStoreSkeleton label="Loading store" />,
    );

    expect(getByRole("status")).toHaveAttribute("aria-label", "Loading store");
    expect(container.textContent).not.toContain("Loading store");
    expect(
      container.querySelectorAll(".react-loading-skeleton").length,
    ).toBeGreaterThan(0);
  });
});
