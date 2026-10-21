import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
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

  describe("arrows", () => {
    const sizes = (client: number, scroll: number) => {
      vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(
        client,
      );
      vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(
        scroll,
      );
    };
    const categories = [1, 2, 3, 4, 5].map((id) => ({
      id,
      title: `Category ${id}`,
    }));
    afterEach(() => vi.restoreAllMocks());

    it("hides the arrows and centres the tiles when everything fits", () => {
      sizes(1300, 1300);
      render(
        <CategoryCarousel
          categories={categories}
          activeId={null}
          onSelect={vi.fn()}
        />,
      );
      expect(screen.queryByLabelText(/scroll categories left/i)).toBeNull();
      expect(screen.queryByLabelText(/scroll categories right/i)).toBeNull();
      expect(screen.getByRole("group")).toHaveClass(
        "categoryCarouselTrack--fits",
      );
    });

    it("keeps the arrows when the tiles overflow the strip", () => {
      sizes(600, 1300);
      render(
        <CategoryCarousel
          categories={categories}
          activeId={null}
          onSelect={vi.fn()}
        />,
      );
      expect(
        screen.getByLabelText(/scroll categories left/i),
      ).toBeInTheDocument();
      expect(
        screen.getByLabelText(/scroll categories right/i),
      ).toBeInTheDocument();
      expect(screen.getByRole("group")).not.toHaveClass(
        "categoryCarouselTrack--fits",
      );
    });
  });
});
