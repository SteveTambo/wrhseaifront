import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import CategoryCarousel from "./CategoryCarousel";

describe("CategoryCarousel", () => {
  it("fills the ribbon with add-category placeholders when fewer than four categories exist", async () => {
    const onSelect = vi.fn();
    const onAddCategory = vi.fn();

    render(
      <CategoryCarousel
        categories={[{ id: "cat-1", title: "Shirts" }]}
        activeId={null}
        onSelect={onSelect}
        onAddCategory={onAddCategory}
      />,
    );

    expect(
      screen.getAllByRole("button", { name: /add category/i }),
    ).toHaveLength(3);

    await userEvent.click(
      screen.getAllByRole("button", { name: /add category/i })[0],
    );
    expect(onAddCategory).toHaveBeenCalledTimes(1);
  });

  it("uses area-specific coming-soon placeholders that stay disabled and fill the ribbon", () => {
    render(
      <CategoryCarousel
        variant="area"
        categories={[{ id: "cat-1", title: "Shirts" }]}
        activeId={null}
        onSelect={vi.fn()}
      />,
    );

    const placeholders = screen.getAllByRole("button", {
      name: /coming soon/i,
    });
    expect(placeholders).toHaveLength(3);
    expect(placeholders[0]).toBeDisabled();
  });

  it("shows disabled placeholders instead of add-category actions for visitors", () => {
    render(
      <CategoryCarousel
        canAddCategory={false}
        categories={[{ id: "cat-1", title: "Shirts" }]}
        activeId={null}
        onSelect={vi.fn()}
        onAddCategory={vi.fn()}
      />,
    );

    const placeholders = screen.getAllByRole("button", {
      name: /coming soon/i,
    });
    expect(placeholders).toHaveLength(3);
    expect(placeholders[0]).toBeDisabled();
    expect(
      screen.queryByRole("button", { name: /add category/i }),
    ).not.toBeInTheDocument();
  });

  it("uses stable generated artwork when a category has no merchant image", () => {
    render(
      <CategoryCarousel
        categories={[
          { id: "beads", title: "Beaded Necklaces" },
          { id: "bracelets", title: "Bracelets" },
          { id: "earrings", title: "Earrings", img: "merchant-earrings.jpg" },
        ]}
        activeId={null}
        onSelect={vi.fn()}
      />,
    );

    const tileImage = (name: string) => {
      const image = screen.getByRole("button", { name }).querySelector("img");
      if (!image) throw new Error(`No image in the "${name}" tile`);
      return image;
    };
    const beadsImage = tileImage("Beaded Necklaces");
    const braceletsImage = tileImage("Bracelets");
    const earringsImage = tileImage("Earrings");

    expect(beadsImage.getAttribute("src")).toMatch(
      /^\/img\/category-muse-0[1-6]\.webp$/,
    );
    expect(beadsImage).toHaveAttribute("loading", "eager");
    expect(beadsImage).toHaveAttribute("fetchpriority", "high");
    expect(braceletsImage.getAttribute("src")).toMatch(
      /^\/img\/category-muse-0[1-6]\.webp$/,
    );
    expect(braceletsImage).toHaveAttribute("loading", "lazy");
    expect(beadsImage.getAttribute("src")).not.toBe(
      braceletsImage.getAttribute("src"),
    );
    expect(earringsImage.getAttribute("src")).toContain(
      "merchant-earrings.jpg",
    );
    expect(
      screen
        .getByRole("button", { name: "Beaded Necklaces" })
        .querySelector(".categoryTileBrand"),
    ).toHaveTextContent("WRHSE");
    expect(
      screen
        .getByRole("button", { name: "Earrings" })
        .querySelector(".categoryTileBrand"),
    ).toBeNull();
  });
});
