import React from "react";
import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import ProductSkeleton from "./ProductSkeleton";

describe("ProductSkeleton", () => {
  it("mirrors the product page's two-column layout", () => {
    const { container } = render(<ProductSkeleton />);
    expect(container.querySelector(".left .images")).not.toBeNull();
    expect(container.querySelector(".left .mainImg")).not.toBeNull();
    expect(container.querySelector(".right h1")).not.toBeNull();
    expect(container.querySelector(".right .price")).not.toBeNull();
    expect(container.querySelector(".right .info")).not.toBeNull();
    expect(
      container.querySelectorAll(".react-loading-skeleton").length,
    ).toBeGreaterThanOrEqual(10);
  });
});
