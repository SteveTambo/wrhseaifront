import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const recover = vi.hoisted(() => vi.fn());
vi.mock("../../lib/recoverPendingPayment", () => ({
  recoverPendingPayment: recover,
}));
vi.mock("../../api/storeApi", () => ({ recordOrder: vi.fn() }));

import useDonationPayment from "./useDonationPayment";
import {
  clearPendingPayment,
  readPendingPayment,
  savePendingPayment,
} from "../../lib/pendingPayment";

beforeEach(() => {
  vi.resetAllMocks();
  sessionStorage.clear();
  recover.mockImplementation(async () => {
    clearPendingPayment("donation");
    return "failed";
  });
  savePendingPayment("donation", {
    intentId: "old-donation",
    signature: "old-signature",
    walletAddress: "donor-wallet",
    paymentMethod: "USDC",
  });
});

describe("donation pending-payment recovery", () => {
  it("clears cached intent state when an earlier payment definitively failed", async () => {
    renderHook(() =>
      useDonationPayment({
        store: { id: 4, name: "Community Store" },
        amount: 12.5,
        customer: { name: "Donor", email: "donor@example.com" },
        detectedCountry: "KE",
        validateForm: () => null,
      }),
    );

    await waitFor(() => expect(recover.mock.calls[0]?.[0]).toBe("donation"));
    expect(readPendingPayment("donation")).toBeNull();
  });
});
