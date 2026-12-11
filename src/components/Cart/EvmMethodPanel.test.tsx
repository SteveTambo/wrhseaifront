import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const { openExternal } = vi.hoisted(() => ({ openExternal: vi.fn() }));
vi.mock("../../lib/native", () => ({ openExternal }));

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

  it("offers only one MetaMask connection for Arc", () => {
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
    const { onConnect } = renderPanel({
      isEvm: true,
      evmChain: arcChain,
      wallets: [phantom, metamask, duplicateMetaMask],
    });

    expect(
      screen.getAllByRole("button", { name: "Connect MetaMask" }),
    ).toHaveLength(1);
    expect(screen.getByText(/network fee is USDC/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Phantom/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Atomic Wallet/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Connect MetaMask" }));
    expect(onConnect).toHaveBeenCalledWith(metamask);
  });

  it("shows an install action when MetaMask is not detected for Arc", () => {
    const { onConnect } = renderPanel({
      isEvm: true,
      evmChain: arcChain,
      wallets: [],
    });
    expect(
      screen.getByRole("link", { name: "Install MetaMask" }),
    ).toHaveAttribute("href", "https://metamask.io/download/");
    expect(screen.queryByRole("link", { name: "Phantom" })).toBeNull();
    expect(onConnect).not.toHaveBeenCalled();
  });

  it("shows a waiting state while MetaMask is connecting", () => {
    renderPanel({
      isEvm: true,
      evmChain: arcChain,
      wallets: [
        {
          id: "metamask",
          name: "MetaMask",
          brand: "metamask" as const,
          provider: { request: vi.fn() },
        },
      ],
      connecting: true,
    });
    expect(
      screen.getByRole("button", { name: "Waiting for MetaMask" }),
    ).toBeDisabled();
    expect(screen.getByText(/open the MetaMask extension/)).toBeInTheDocument();
  });

  it("shows the connected Arc account and a quieter account switch", () => {
    const metamask = {
      id: "metamask",
      name: "MetaMask",
      icon: "/metamask.svg",
      brand: "metamask" as const,
      provider: { request: vi.fn() },
    };
    const { onConnect } = renderPanel({
      isEvm: true,
      evmChain: arcChain,
      wallets: [metamask],
      walletAddress: "0x1111111111111111111111111111111111111111",
    });
    expect(screen.getByText("Connected")).toBeVisible();
    expect(screen.getByText("0x1111…1111")).toBeVisible();
    fireEvent.click(
      screen.getByRole("button", { name: "Use another account" }),
    );
    expect(onConnect).toHaveBeenCalledWith(metamask);
  });
});

describe("MetaMask wallet behavior", () => {
  it("uses the MetaMask app link in the generic mobile wallet fallback", () => {
    Object.defineProperty(navigator, "userAgent", {
      value:
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1",
      configurable: true,
    });
    try {
      renderPanel({ isEvm: true });

      expect(screen.getByRole("link", { name: "MetaMask" })).toHaveAttribute(
        "href",
        expect.stringMatching(
          /^https:\/\/metamask\.app\.link\/dapp\/http:\/\/localhost/,
        ),
      );
    } finally {
      Reflect.deleteProperty(navigator, "userAgent");
    }
  });

  it("opens MetaMask on mobile with the cart carried in the deeplink", () => {
    vi.mocked(openExternal).mockClear();
    Object.defineProperty(navigator, "userAgent", {
      value:
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1",
      configurable: true,
    });
    try {
      const { onConnect } = renderPanel({
        isEvm: true,
        evmChain: arcChain,
        products: [
          {
            id: 1,
            title: "Coffee",
            price: 5,
            isConsignment: false,
            supplierWallet: null,
            quantity: 1,
            tenantSlug: null,
            areaIds: [],
          },
        ],
      });

      fireEvent.click(screen.getByRole("button", { name: "Open in MetaMask" }));

      const href = vi.mocked(openExternal).mock.calls[0]?.[0];
      expect(href).toMatch(/^https:\/\/metamask\.app\.link\/dapp\//);
      expect(href).toContain("/dapp/http://localhost");
      expect(new URL(href!).searchParams.get("cart")).toBeTruthy();
      expect(onConnect).not.toHaveBeenCalled();
    } finally {
      Reflect.deleteProperty(navigator, "userAgent");
    }
  });
});
