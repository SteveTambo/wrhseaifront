import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { MemoryRouter } from "react-router-dom";
import ProductsList from "./ProductsList";

const mockFetchMyProducts = vi.fn();
const mockFetchSharedProducts = vi.fn();
const mockFetchTeamMembers = vi.fn();
const mockShareProduct = vi.fn();

vi.mock("../../api/storeApi", () => ({
  fetchMyProducts: (...args) => mockFetchMyProducts(...args),
  fetchSharedProducts: (...args) => mockFetchSharedProducts(...args),
  shareProduct: (...args) => mockShareProduct(...args),
  deleteProduct: vi.fn(),
}));

vi.mock("../../api/accountApi", () => ({
  fetchTeamMembers: (...args) => mockFetchTeamMembers(...args),
}));

describe("ProductsList", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchMyProducts.mockResolvedValue([
      {
        id: 1,
        title: "Main product",
        price: "10.00",
        quantity: 4,
        type: "normal",
      },
    ]);
    mockFetchSharedProducts.mockResolvedValue([
      {
        id: 101,
        title: "Shared product",
        price: "12.00",
        quantity: 2,
        type: "featured",
        shared: true,
      },
    ]);
    mockFetchTeamMembers.mockResolvedValue([
      { id: "u-2", username: "teammate", email: "teammate@example.com" },
    ]);
  });

  it("shows a shared products tab and hides edit/delete actions for shared rows", async () => {
    render(
      <MemoryRouter>
        <ProductsList />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("heading", { name: "Products" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Shared products" }),
    ).toBeInTheDocument();

    await waitFor(() => expect(mockFetchSharedProducts).toHaveBeenCalled());

    const button = screen.getByRole("button", { name: "Shared products" });
    button.click();

    expect(await screen.findByText("Shared product")).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Edit" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Delete" }),
    ).not.toBeInTheDocument();
  });

  it("keeps the product list visible if team/shared fetches fail", async () => {
    mockFetchSharedProducts.mockRejectedValueOnce(new Error("Request failed with status code 500"));
    mockFetchTeamMembers.mockRejectedValueOnce(new Error("Request failed with status code 500"));

    render(
      <MemoryRouter>
        <ProductsList />
      </MemoryRouter>,
    );

    expect(await screen.findByText("Main product")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Shared products" }));

    expect(
      await screen.findByText("No shared products yet. Share one from your products list."),
    ).toBeInTheDocument();
  });

  it("accepts legacy team-members that only expose an id field when sharing", async () => {
    mockFetchTeamMembers.mockResolvedValueOnce([
      { id: "legacy-user-42", username: "legacy teammate" },
    ]);

    render(
      <MemoryRouter>
        <ProductsList />
      </MemoryRouter>,
    );

    await waitFor(() => expect(mockFetchTeamMembers).toHaveBeenCalled());

    const select = await screen.findByRole("combobox");
    await userEvent.click(select);
    await userEvent.click(screen.getByRole("option", { name: "legacy teammate" }));

    await userEvent.click(screen.getByRole("button", { name: "Share" }));

    await waitFor(() =>
      expect(mockShareProduct).toHaveBeenCalledWith(1, "legacy-user-42"),
    );
  });
});
