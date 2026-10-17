import React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { MemoryRouter } from "react-router-dom";
import { renderWithQueryClient as render } from "../../test/renderWithQueryClient";
import authReducer from "../../redux/authSlice";
import { AccountQueryProvider } from "../../lib/accountQueryScope";
import DraftProductsPanel from "./DraftProductsPanel";

const mocks = vi.hoisted(() => ({
  fetchMyProducts: vi.fn(),
  publishProductDraft: vi.fn(),
  deleteProduct: vi.fn(),
}));

vi.mock("../../api/storeApi", () => ({
  fetchMyProducts: (params: { status?: string }) =>
    mocks.fetchMyProducts(params),
  publishProductDraft: (id: string | number) => mocks.publishProductDraft(id),
  deleteProduct: (id: string | number) => mocks.deleteProduct(id),
}));

function renderPanel() {
  const store = configureStore({ reducer: { auth: authReducer } });
  return render(
    <Provider store={store}>
      <AccountQueryProvider>
        <MemoryRouter>
          <DraftProductsPanel search="" />
        </MemoryRouter>
      </AccountQueryProvider>
    </Provider>,
  );
}

describe("DraftProductsPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.fetchMyProducts
      .mockResolvedValueOnce([
        { id: 22, title: "Agent draft", price: "15.00", isDraft: true },
      ])
      .mockResolvedValue([]);
    mocks.publishProductDraft.mockResolvedValue({
      id: 22,
      title: "Agent draft",
      isDraft: false,
    });
  });

  it("loads private drafts separately and publishes after confirmation", async () => {
    renderPanel();
    expect(await screen.findByText("Agent draft")).toBeInTheDocument();
    expect(mocks.fetchMyProducts).toHaveBeenCalledWith(
      expect.objectContaining({ status: "draft" }),
    );

    await userEvent.click(screen.getByRole("button", { name: "Publish" }));
    expect(screen.getByText("Publish this draft?")).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: "Publish draft" }),
    );

    await waitFor(() =>
      expect(mocks.publishProductDraft).toHaveBeenCalledWith(22),
    );
  });
});
