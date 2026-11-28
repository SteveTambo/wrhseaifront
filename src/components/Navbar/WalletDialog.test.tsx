import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const { listWalletProviders, openExternal } = vi.hoisted(() => ({
  listWalletProviders: vi.fn(),
  openExternal: vi.fn(),
}));
vi.mock("../../walletProviders", () => ({ listWalletProviders }));
vi.mock("../../lib/native", () => ({
  openExternal,
  pushBackHandler: vi.fn(() => () => {}),
}));
const { discoverEvmWallets } = vi.hoisted(() => ({
  discoverEvmWallets: vi.fn(),
}));
vi.mock("../../lib/evmWallet", () => ({ discoverEvmWallets }));

import WalletDialog from "./WalletDialog";
import type { WalletId } from "../../walletProviders";

const option = (name: RegExp) => screen.getByRole("button", { name });

describe("WalletDialog", () => {
  beforeEach(() => {
    openExternal.mockClear();
    listWalletProviders.mockReturnValue([
      { id: "phantom", name: "Phantom", icon: "/p.png", installed: true },
      {
        id: "solflare",
        name: "Solflare",
        icon: "/s.png",
        installed: false,
        canOpenInApp: true,
      },
    ]);
    discoverEvmWallets.mockResolvedValue([
      {
        id: "metamask",
        name: "MetaMask",
        icon: "/metamask.png",
        brand: "metamask",
        provider: { request: vi.fn() },
      },
    ]);
  });

  it("says which wallets are detected and which open in their app", async () => {
    render(
      <WalletDialog
        open
        onClose={vi.fn()}
        connectWallet={vi.fn()}
        connectMetaMask={vi.fn()}
        evmWalletAddress={null}
      />,
    );
    expect(option(/Phantom/)).toHaveTextContent("Detected");
    expect(option(/Solflare/)).toHaveTextContent("Open in Solflare");
    expect(option(/Solflare/)).toHaveTextContent("needs the app");
    await vi.waitFor(() =>
      expect(option(/MetaMask/)).toHaveTextContent("Detected"),
    );
  });

  it("locks the other options while one wallet connects, then closes on success", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    /** @type {(value: boolean) => void} */
    let finish!: (value: boolean) => void;
    const connectWallet = vi.fn(
      (_walletId: WalletId) =>
        new Promise<boolean>((resolve) => {
          finish = resolve;
        }),
    );
    render(
      <WalletDialog
        open
        onClose={onClose}
        connectWallet={connectWallet}
        connectMetaMask={vi.fn()}
        evmWalletAddress={null}
      />,
    );
    await user.click(option(/Phantom/));
    expect(option(/Connecting/)).toHaveAttribute("aria-busy", "true");
    expect(option(/Solflare/)).toBeDisabled();
    finish(true);
    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(connectWallet).toHaveBeenCalledWith("phantom");
  });

  it("stays open and unlocks when the wallet declines", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(
      <WalletDialog
        open
        onClose={onClose}
        connectWallet={vi.fn().mockResolvedValue(false)}
        connectMetaMask={vi.fn()}
        evmWalletAddress={null}
      />,
    );
    await user.click(option(/Phantom/));
    await vi.waitFor(() => expect(option(/Solflare/)).toBeEnabled());
    expect(onClose).not.toHaveBeenCalled();
  });

  it("connects MetaMask independently from the Solana wallet callback", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const connectMetaMask = vi.fn().mockResolvedValue(true);
    render(
      <WalletDialog
        open
        onClose={onClose}
        connectWallet={vi.fn()}
        connectMetaMask={connectMetaMask}
        evmWalletAddress={null}
      />,
    );
    await user.click(option(/MetaMask/));
    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(connectMetaMask).toHaveBeenCalledWith(
      expect.objectContaining({ brand: "metamask" }),
    );
  });

  it("opens the MetaMask deep link when the app is not injected", async () => {
    const user = userEvent.setup();
    const connectMetaMask = vi.fn().mockResolvedValue(false);
    const url = "https://metamask.app.link/dapp/www.wrhse.top/cart?cart=abc";
    discoverEvmWallets.mockResolvedValueOnce([]);
    render(
      <WalletDialog
        open
        onClose={vi.fn()}
        connectWallet={vi.fn()}
        connectMetaMask={connectMetaMask}
        metaMaskOpenInAppUrl={url}
        evmWalletAddress={null}
      />,
    );

    await vi.waitFor(() =>
      expect(option(/MetaMask/)).toHaveTextContent("Open in MetaMask"),
    );
    expect(option(/MetaMask/)).toHaveTextContent("needs the app");
    await user.click(option(/MetaMask/));

    expect(openExternal).toHaveBeenCalledWith(url);
    expect(connectMetaMask).not.toHaveBeenCalled();
  });
});
