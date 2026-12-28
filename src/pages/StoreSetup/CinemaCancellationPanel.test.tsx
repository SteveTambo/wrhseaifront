import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CinemaCancellationPanel from "./CinemaCancellationPanel";
import { cancelCinemaScreening, recordCinemaRefund } from "../../api/cinemaApi";

vi.mock("../../api/cinemaApi", () => ({
  cancelCinemaScreening: vi.fn(),
  recordCinemaRefund: vi.fn(),
}));

const order = {
  id: 7,
  reference: "ref-7",
  customerName: "Ada",
  netAmountUsdc: 8,
  refunded: false,
};

beforeEach(() => {
  vi.mocked(cancelCinemaScreening).mockReset();
  vi.mocked(recordCinemaRefund).mockReset();
});

describe("CinemaCancellationPanel", () => {
  it("queues an escrow refund without asking for a transaction signature", async () => {
    vi.mocked(cancelCinemaScreening).mockResolvedValue([
      { ...order, settlementMode: "escrow" },
    ]);
    vi.mocked(recordCinemaRefund).mockResolvedValue(undefined);
    render(<CinemaCancellationPanel productId="12" />);
    await userEvent.click(
      screen.getByRole("button", { name: "Cancel screening" }),
    );
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", {
        name: "Cancel screening",
      }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Request escrow refund" }),
    );
    expect(recordCinemaRefund).toHaveBeenCalledWith(7, "");
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Escrow refund queued",
    );
  });

  it("asks in a dialog first, and cancels nothing if the merchant keeps the screening", async () => {
    render(<CinemaCancellationPanel productId="12" />);
    await userEvent.click(
      screen.getByRole("button", { name: "Cancel screening" }),
    );

    const dialog = await screen.findByRole("dialog", {
      name: "Cancel this screening?",
    });
    expect(dialog).toHaveTextContent("can't be undone");
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Keep screening" }),
    );

    expect(cancelCinemaScreening).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  });

  it("cancels once confirmed and lists the paid orders to refund", async () => {
    vi.mocked(cancelCinemaScreening).mockResolvedValue([order]);
    render(<CinemaCancellationPanel productId="12" />);
    await userEvent.click(
      screen.getByRole("button", { name: "Cancel screening" }),
    );
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Cancel screening" }),
    );

    expect(cancelCinemaScreening).toHaveBeenCalledWith("12");
    expect(await screen.findByText("Order ref-7")).toBeInTheDocument();
    expect(screen.getByText("8.00 USDC net")).toBeInTheDocument();
    expect(screen.getByText("Cancelled")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Refresh refund list" }),
    ).toBeInTheDocument();
  });

  it("records a refund only once a transaction reference is entered", async () => {
    vi.mocked(cancelCinemaScreening).mockResolvedValue([order]);
    vi.mocked(recordCinemaRefund).mockResolvedValue(undefined);
    render(<CinemaCancellationPanel productId="12" />);
    await userEvent.click(
      screen.getByRole("button", { name: "Cancel screening" }),
    );
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", {
        name: "Cancel screening",
      }),
    );

    const record = await screen.findByRole("button", { name: "Record refund" });
    expect(record).toBeDisabled();
    await userEvent.type(
      screen.getByLabelText(/Transaction signature/),
      "  5Kxyz  ",
    );
    expect(record).toBeEnabled();
    await userEvent.click(record);

    expect(recordCinemaRefund).toHaveBeenCalledWith(7, "5Kxyz");
    expect(
      await screen.findByText("Merchant-confirmed refund recorded"),
    ).toBeInTheDocument();
  });

  it("shows why a cancellation failed, in the panel, and closes the dialog", async () => {
    vi.mocked(cancelCinemaScreening).mockRejectedValue(
      new Error("The screening has started."),
    );
    render(<CinemaCancellationPanel productId="12" />);
    await userEvent.click(
      screen.getByRole("button", { name: "Cancel screening" }),
    );
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", {
        name: "Cancel screening",
      }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The screening has started.",
    );
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  });
});
