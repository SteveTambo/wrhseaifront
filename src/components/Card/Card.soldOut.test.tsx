import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Provider } from "react-redux";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Card from "./Card";
import type { Product } from "../../api/marketplaceApi";
import { createAppStore } from "../../redux/store";

vi.mock("../../api/marketplaceApi", () => ({
  fetchProduct: vi.fn(),
  fetchAreas: vi.fn(async () => []),
}));

const Wrapper = ({ children }: { children: React.ReactNode }) => (
  <Provider store={createAppStore()}>
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  </Provider>
);

const renderCard = (item: Partial<Product>) =>
  render(
    <Card
      item={{
        id: 1,
        title: "Tee",
        price: 10,
        quantity: 3,
        tenantSlug: "shop",
        categories: [],
        acceptedPaymentMethods: ["USDC"],
        ...item,
      }}
      quickAdd
      showApparelSizePicker
    />,
    { wrapper: Wrapper },
  );

// Regression: the Fashion card's size picker dropped sold-out sizes, so
// shoppers could not tell a size was sold out rather than never stocked.
describe("Card sold-out sizes", () => {
  it("keeps a sold-out size listed, greyed out", () => {
    renderCard({ sizes: ["S", "M"], sizeInventory: { S: 0, M: 4 } });
    const select = screen.getByRole("combobox", { name: "Size" });
    const sold = Array.from((select as HTMLSelectElement).options).find(
      (option) => option.value === "S",
    );
    expect(sold?.text).toBe("S · Sold out");
    expect(sold?.disabled).toBe(true);
    expect(screen.getByRole("button", { name: /Add to cart/ })).toBeEnabled();
  });

  it("turns off Add to cart when every size is sold out", () => {
    renderCard({ sizes: ["S", "M"], sizeInventory: { S: 0, M: 0 } });
    expect(screen.getByRole("button", { name: /Add to cart/ })).toBeDisabled();
  });
});
