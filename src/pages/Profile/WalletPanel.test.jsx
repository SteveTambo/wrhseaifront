import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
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

describe("WalletPanel rewards", () => {
  it("refreshes the displayed token balance after a successful claim", async () => {
    const user = userEvent.setup();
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
  });
});
