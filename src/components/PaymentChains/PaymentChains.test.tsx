import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";

vi.mock("../../api/multichainApi", () => ({
  fetchMerchantChains: async () => [
    { chain: "solana", name: "Solana", ready: true, enabled: true },
    {
      chain: "evm:84532",
      name: "Base Sepolia",
      ready: true,
      enabled: true,
      testnet: true,
    },
    {
      chain: "evm:80002",
      name: "Polygon Amoy",
      ready: false,
      enabled: false,
      testnet: true,
    },
  ],
}));

import PaymentChains from "./PaymentChains";

describe("payment networks card", () => {
  it("lists each network with its status, and points to the missing EVM address", async () => {
    render(<PaymentChains />);
    const items = await screen.findAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(within(items[0]).getByText("Ready")).toBeTruthy();
    expect(within(items[1]).getByText("Test network")).toBeTruthy();
    expect(within(items[2]).getByText("Needs EVM address")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: /Add your EVM address in IVANA/ }),
    ).toBeTruthy();
  });
});
