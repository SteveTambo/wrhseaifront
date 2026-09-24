import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mocks = vi.hoisted(() => ({
  checkRewardClaimRequirements: vi.fn(),
  claimRewards: vi.fn(),
  createHbxTokenAccount: vi.fn(),
  refreshHbxBalance: vi.fn(),
  showToast: vi.fn(),
}));

vi.mock("../../api/accountApi", () => ({
  checkRewardClaimRequirements: mocks.checkRewardClaimRequirements,
  claimRewards: mocks.claimRewards,
}));
vi.mock("../../lib/rewardsAta", () => ({
  createHbxTokenAccount: mocks.createHbxTokenAccount,
}));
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
    mocks.checkRewardClaimRequirements.mockResolvedValue({ ataExists: true });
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
    mocks.checkRewardClaimRequirements.mockResolvedValue({ ataExists: true });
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

  it("shows a backend SOL requirement and does not start the claim", async () => {
    const user = userEvent.setup();
    const backendMessage =
      "You need 0.00203928 SOL to finish claiming your tokens.";
    mocks.checkRewardClaimRequirements.mockRejectedValue({
      response: { data: { error: backendMessage } },
    });

    render(<WalletPanel rewardPoints={1} />);
    await user.click(screen.getByRole("button", { name: "Claim rewards" }));

    await waitFor(() =>
      expect(mocks.showToast).toHaveBeenCalledWith(backendMessage, "error"),
    );
    expect(mocks.claimRewards).not.toHaveBeenCalled();
  });

  it("has the user create the missing HBX account before claiming", async () => {
    const user = userEvent.setup();
    mocks.checkRewardClaimRequirements.mockResolvedValue({
      ataExists: false,
      mintAddress: "hbx-mint-address",
      ataMessage: "Approve creation of your HBX token account.",
    });
    mocks.createHbxTokenAccount.mockResolvedValue("ata-signature");
    mocks.claimRewards.mockResolvedValue({ hbxAmount: 1, rewardPoints: 0 });
    mocks.refreshHbxBalance.mockResolvedValue(1);

    render(<WalletPanel rewardPoints={1} />);
    await user.click(screen.getByRole("button", { name: "Claim rewards" }));

    await waitFor(() => expect(mocks.claimRewards).toHaveBeenCalledTimes(1));
    expect(mocks.createHbxTokenAccount).toHaveBeenCalledWith(
      "5F4eA1exampleWalletAddress123456789",
      "hbx-mint-address",
    );
    expect(
      mocks.checkRewardClaimRequirements.mock.invocationCallOrder[0],
    ).toBeLessThan(mocks.createHbxTokenAccount.mock.invocationCallOrder[0]);
    expect(
      mocks.createHbxTokenAccount.mock.invocationCallOrder[0],
    ).toBeLessThan(mocks.claimRewards.mock.invocationCallOrder[0]);
  });
});
