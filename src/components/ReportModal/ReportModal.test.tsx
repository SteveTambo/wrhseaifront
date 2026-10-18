import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const reportTarget = vi.hoisted(() => vi.fn());
const showToast = vi.hoisted(() => vi.fn());
vi.mock("../../api/reportApi", () => ({ reportTarget }));
vi.mock("../../lib/toastStore", () => ({ showToast }));
vi.mock("../../hooks/useBackButton", () => ({ default: vi.fn() }));

import type { ComponentProps } from "react";
import ReportModal from "./ReportModal";

const props: ComponentProps<typeof ReportModal> = {
  open: true,
  onClose: vi.fn(),
  targetType: "PRODUCT",
  targetId: 42,
  title: "Report this product",
  reasons: ["Counterfeit", "Scam"],
};

beforeEach(() => {
  vi.resetAllMocks();
});

describe("ReportModal", () => {
  it("renders nothing while closed", () => {
    const { container } = render(<ReportModal {...props} open={false} />);
    expect(container.firstChild).toBeNull();
  });

  it("keeps Submit disabled until there is a reason, and a chip fills it in", () => {
    render(<ReportModal {...props} />);
    const submit = screen.getByRole<HTMLButtonElement>("button", {
      name: "Submit Report",
    });
    expect(submit.disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Scam" }));
    expect(screen.getByLabelText<HTMLTextAreaElement>(/Reason/).value).toBe(
      "Scam",
    );
    expect(submit.disabled).toBe(false);
  });

  it("caps the reason at 300 characters", () => {
    render(<ReportModal {...props} />);
    fireEvent.change(screen.getByLabelText(/Reason/), {
      target: { value: "x".repeat(400) },
    });
    expect(
      screen.getByLabelText<HTMLTextAreaElement>(/Reason/).value,
    ).toHaveLength(300);
  });

  it("submits the target and reason, confirms, and closes", async () => {
    reportTarget.mockResolvedValue({ message: "Report received" });
    render(<ReportModal {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Counterfeit" }));
    fireEvent.click(screen.getByRole("button", { name: "Submit Report" }));

    await waitFor(() => expect(props.onClose).toHaveBeenCalled());
    expect(reportTarget).toHaveBeenCalledWith({
      targetType: "PRODUCT",
      targetId: 42,
      reason: "Counterfeit",
    });
    expect(showToast).toHaveBeenCalledWith(
      "Report submitted successfully!",
      "success",
    );
  });

  it("says so, as info, when the account has already reported this", async () => {
    reportTarget.mockResolvedValue({
      message: "You've already reported this.",
    });
    render(<ReportModal {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Scam" }));
    fireEvent.click(screen.getByRole("button", { name: "Submit Report" }));

    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith(
        "You've already reported this.",
        "info",
      ),
    );
  });

  it("shows the server's message on failure and stays open", async () => {
    reportTarget.mockRejectedValue({
      response: { data: { message: "Log in to report." } },
    });
    render(<ReportModal {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Scam" }));
    fireEvent.click(screen.getByRole("button", { name: "Submit Report" }));

    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith("Log in to report.", "error"),
    );
    expect(props.onClose).not.toHaveBeenCalled();
  });
});
