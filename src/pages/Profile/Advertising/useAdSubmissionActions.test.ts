import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const submit = vi.hoisted(() => vi.fn(async () => ({})));
vi.mock("../../../api/advertisingApi", () => ({
  createAdDraft: vi.fn(),
  deleteAdDraft: vi.fn(),
  submitAdSubmission: submit,
}));

import { useAdSubmissionActions } from "./useAdSubmissionActions";

// Regression: after paying, the submissions reloaded while the payment dialog
// still showed its success, so the page behind it said the month "already"
// had a submitted entry, as if the payment had failed.
describe("useAdSubmissionActions after a payment", () => {
  const setup = () => {
    const options = {
      onChanged: vi.fn(),
      onSubmitted: vi.fn(),
      setPhotos: vi.fn(),
      setAgreed: vi.fn(),
    };
    const { result } = renderHook(() => useAdSubmissionActions(options));
    act(() => result.current.setPayDraft({ id: "s1" } as never));
    return { result, options };
  };

  it("submits without reloading the page behind the open dialog", async () => {
    const { result, options } = setup();
    await act(() =>
      result.current.paid({ intentId: "i1", txSignature: "sig1" }),
    );
    expect(submit).toHaveBeenCalledWith("s1", {
      intentId: "i1",
      txSignature: "sig1",
    });
    expect(options.onChanged).not.toHaveBeenCalled();
    expect(options.onSubmitted).not.toHaveBeenCalled();
  });

  it("reloads and opens the Submitted list once the dialog closes", () => {
    const { result, options } = setup();
    act(() => result.current.closePayment(true));
    expect(options.onSubmitted).toHaveBeenCalledOnce();
    expect(result.current.payDraft).toBeNull();
  });
});
