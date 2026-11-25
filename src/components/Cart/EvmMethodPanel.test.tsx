import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import EvmMethodPanel from "./EvmMethodPanel";

const options = [
  { chain: "solana", name: "Solana" },
  { chain: "evm:137", name: "Polygon" },
];
const arcChain = {
  chain: "evm:5042002",
  name: "Arc Testnet",
  paymentMode: "arc-router",
};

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

  it("offers every detected wallet for Arc so capability can be checked", () => {
    const phantom = {
      id: "phantom",
      name: "Phantom",
      provider: { request: vi.fn() },
      brand: "phantom" as const,
    };
    const metamask = {
      id: "metamask",
      name: "MetaMask",
      provider: { request: vi.fn() },
      brand: "metamask" as const,
    };
    const duplicateMetaMask = { ...metamask, id: "metamask-duplicate" };
    const compatibleWallet = {
      id: "other",
      name: "Atomic Wallet",
      provider: { request: vi.fn() },
      brand: "other" as const,
    };
    const { onConnect } = renderPanel({
      isEvm: true,
      evmChain: arcChain,
      wallets: [phantom, metamask, duplicateMetaMask, compatibleWallet],
    });

    expect(
      screen.getAllByRole("button", { name: /Connect wallet/ }),
    ).toHaveLength(4);
    fireEvent.click(
      screen.getByRole("button", { name: /Connect wallet Atomic Wallet/ }),
    );
    expect(onConnect).toHaveBeenCalledWith(compatibleWallet);
  });

  it("shows the atomic-batch requirement when no wallet is detected for Arc", () => {
    renderPanel({ isEvm: true, evmChain: arcChain, wallets: [] });
    expect(
      screen.getByRole("button", { name: "Connect wallet" }),
    ).toBeVisible();
    expect(
      screen.getByText(/Choose an atomic-batch wallet; no payment was sent/),
    ).toBeVisible();
    expect(screen.queryByRole("link", { name: "MetaMask" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Phantom" })).toBeNull();
  });
});
