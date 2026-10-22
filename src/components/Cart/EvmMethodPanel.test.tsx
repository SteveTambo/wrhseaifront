import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import EvmMethodPanel from "./EvmMethodPanel";

const options = [
  { chain: "solana", name: "Solana" },
  { chain: "evm:137", name: "Polygon" },
];

function renderPanel(overrides = {}) {
  const onChangeChain = vi.fn();
  const onConnect = vi.fn();
  render(
    <EvmMethodPanel
      options={options}
      paymentChain="solana"
      onChangeChain={onChangeChain}
      isEvm={false}
      wallets={[]}
      onConnect={onConnect}
      {...overrides}
    />,
  );
  return { onChangeChain, onConnect };
}

describe("EvmMethodPanel", () => {
  it("lists enabled networks and changes the selected network", async () => {
    const { onChangeChain } = renderPanel();
    fireEvent.mouseDown(
      screen.getByRole("combobox", { name: "Payment network" }),
    );
    fireEvent.click(await screen.findByRole("option", { name: /Polygon/ }));
    expect(onChangeChain).toHaveBeenCalledWith("evm:137");
  });

  it("shows the mobile Phantom link when no EVM wallet is detected", () => {
    const { onConnect } = renderPanel({ isEvm: true });
    expect(screen.getByText(/network fee/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Phantom" })).toHaveAttribute(
      "href",
      expect.stringContaining("phantom.app/ul/browse/"),
    );
    fireEvent.click(screen.getByRole("button", { name: "Connect wallet" }));
    expect(onConnect).toHaveBeenCalledWith();
  });

  it("offers reconnect with wallet branding when already connected", () => {
    const wallet = {
      id: "phantom",
      name: "Phantom",
      icon: "/phantom.svg",
      provider: { request: vi.fn() },
    };
    const { onConnect } = renderPanel({
      isEvm: true,
      wallets: [wallet],
      walletAddress: "0x123",
    });
    expect(
      screen.getByRole("button", { name: "Reconnect Phantom" }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Reconnect Phantom" }));
    expect(onConnect).toHaveBeenCalledWith(wallet);
  });
});
