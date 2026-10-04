import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const { listWalletProviders } = vi.hoisted(() => ({
  listWalletProviders: vi.fn(),
}));
vi.mock("../../walletProviders", () => ({ listWalletProviders }));

import WalletDialog from "./WalletDialog";

const option = (/** @type {RegExp} */ name) =>
  screen.getByRole("button", { name });

describe("WalletDialog", () => {
  beforeEach(() => {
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
  });

  it("says which wallets are detected and which open in their app", () => {
    render(<WalletDialog open onClose={vi.fn()} connectWallet={vi.fn()} />);
    expect(option(/Phantom/)).toHaveTextContent("Detected");
    expect(option(/Solflare/)).toHaveTextContent("Open in Solflare");
    expect(option(/Solflare/)).toHaveTextContent("needs the app");
  });

  it("locks the other options while one wallet connects, then closes on success", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    /** @type {(value: boolean) => void} */
    let finish = () => {};
    const connectWallet = vi.fn(
      () => new Promise((resolve) => (finish = resolve)),
    );
    render(
      <WalletDialog open onClose={onClose} connectWallet={connectWallet} />,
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
      />,
    );
    await user.click(option(/Phantom/));
    await vi.waitFor(() => expect(option(/Solflare/)).toBeEnabled());
    expect(onClose).not.toHaveBeenCalled();
  });
});
