import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import CategoryCarousel from "./CategoryCarousel";

describe("more categories dialog", () => {
  const many = Array.from({ length: 8 }, (_, index) => ({
    id: index + 1,
    title: `Category ${index + 1}`,
  }));
  const open = async (activeId: number | null = null) => {
    const onSelect = vi.fn();
    render(
      <CategoryCarousel
        categories={many}
        activeId={activeId}
        onSelect={onSelect}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: /see more/i }));
    return onSelect;
  };

  it("lists the categories that did not fit and selects one", async () => {
    const onSelect = await open();
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("Category 7");
    expect(dialog).toHaveTextContent("Category 8");
    await userEvent.click(screen.getByRole("button", { name: /Category 8/ }));
    expect(onSelect).toHaveBeenCalledWith(8);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("closes on Escape and from the close button", async () => {
    await open();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: /see more/i }));
    await userEvent.click(
      screen.getByRole("button", { name: /close category list/i }),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("marks the active category and clears it on a second pick", async () => {
    const onSelect = await open(7);
    const active = screen.getByRole("button", { name: /Category 7/ });
    expect(active).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(active);
    expect(onSelect).toHaveBeenCalledWith(null);
  });
});
