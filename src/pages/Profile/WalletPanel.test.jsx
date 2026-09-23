import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mocks = vi.hoisted(() => ({
  claimRewards: vi.fn(),
  refreshHbxBalance: vi.fn(),
  showToast: vi.fn(),
}));

vi.mock("../../api/accountApi", () => ({ claimRewards: mocks.claimRewards }));
vi.mock("../../hooks/useWalletConnection", () => ({
  default: () => ({
    walletAddress: "5F4eA1exampleWalletAddress123456789",
    hbxBalance: 10,
    connectWallet: vi.fn(),
    disconnectWallet: vi.fn(),
    refreshHbxBalance: mocks.refreshHbxBalance,
  }),
}));
vi.mock("../../lib/toastStore", () => ({ showToast: mocks.showToast }));
vi.mock("../../components/Navbar/WalletDialog", () => ({
  default: () => null,
}));

import WalletPanel from "./WalletPanel";
import { WALLET_BALANCE_REFRESH_EVENT } from "../../lib/walletBalanceEvents";

describe("WalletPanel rewards", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("explains when there are no rewards to claim", async () => {
    const user = userEvent.setup();

    render(<WalletPanel rewardPoints={0} />);
    await user.click(screen.getByRole("button", { name: "Claim rewards" }));

    expect(mocks.claimRewards).not.toHaveBeenCalled();
    expect(mocks.showToast).toHaveBeenCalledWith(
      "You have no rewards available to claim yet.",
      "info",
    );
  });

  it("refreshes the displayed token balance after a successful claim", async () => {
    const user = userEvent.setup();
    const refreshListener = vi.fn();
    window.addEventListener(WALLET_BALANCE_REFRESH_EVENT, refreshListener);
    mocks.claimRewards.mockResolvedValue({ hbxAmount: 1, rewardPoints: 0 });
    mocks.refreshHbxBalance.mockResolvedValue(undefined);

    render(<WalletPanel rewardPoints={1} />);
    await user.click(screen.getByRole("button", { name: "Claim rewards" }));

    expect(mocks.claimRewards).toHaveBeenCalledWith(
      "5F4eA1exampleWalletAddress123456789",
    );
    expect(mocks.refreshHbxBalance).toHaveBeenCalledWith(
      "5F4eA1exampleWalletAddress123456789",
    );
    expect(refreshListener).toHaveBeenCalledTimes(1);
    window.removeEventListener(WALLET_BALANCE_REFRESH_EVENT, refreshListener);
  });

  it("keeps a successful claim separate from a delayed balance refresh", async () => {
    const user = userEvent.setup();
    mocks.claimRewards.mockResolvedValue({ hbxAmount: 1, rewardPoints: 0 });
    mocks.refreshHbxBalance.mockResolvedValue(null);

    render(<WalletPanel rewardPoints={1} />);
    await user.click(screen.getByRole("button", { name: "Claim rewards" }));

    await waitFor(
      () => {
        expect(mocks.claimRewards).toHaveBeenCalledTimes(1);
        expect(mocks.showToast).toHaveBeenCalledWith(
          "1 HBX claimed successfully.",
          "success",
        );
        expect(mocks.showToast).toHaveBeenCalledWith(
          "Your claim succeeded. The HBX balance will update shortly.",
          "info",
        );
      },
      { timeout: 2500 },
    );
  });
});
