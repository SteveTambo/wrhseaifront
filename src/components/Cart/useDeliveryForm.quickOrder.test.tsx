import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import useDeliveryForm from "./useDeliveryForm";

const mocks = vi.hoisted(() => ({
  detectCountry: vi.fn(),
  loadDeliveryLocations: vi.fn(),
}));

vi.mock("../../lib/detectCountry", () => ({
  detectCountry: mocks.detectCountry,
}));
vi.mock("../../lib/deliveryLocations", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    loadDeliveryLocations: mocks.loadDeliveryLocations,
  };
});
vi.mock("../../lib/evmPending", () => ({ readEvmAttempt: () => null }));

describe("useDeliveryForm food quick order", () => {
  const render = () =>
    renderHook(() =>
      useDeliveryForm({
        step: "details",
        detailsStep: "details",
        open: true,
        cinemaAttendance: false,
        foodOrder: true,
      }),
    );

  it("asks for no contact details, only consent, and needs no delivery eligibility or locations", async () => {
    mocks.detectCountry.mockResolvedValue("US");
    mocks.loadDeliveryLocations.mockResolvedValue({ states: [] });

    const { result } = render();

    await waitFor(() => expect(result.current.countryEligible).toBe(true));
    expect(result.current.missingFields).toEqual([]);
    expect(mocks.loadDeliveryLocations).not.toHaveBeenCalled();

    expect(result.current.validateForm()).toMatch(/payment is final/i);
    act(() => result.current.setConsentAccepted(true));
    expect(result.current.validateForm()).toBeNull();
  });

  it("still checks an email that was typed", async () => {
    mocks.detectCountry.mockResolvedValue("US");
    const { result } = render();
    await waitFor(() => expect(result.current.countryEligible).toBe(true));

    act(() => {
      result.current.setCustomer({
        name: "",
        email: "not-an-email",
        phone: "",
        province: "",
        city: "",
        address: "",
      });
      result.current.setConsentAccepted(true);
      result.current.setAttemptedPay(true);
    });

    expect(result.current.validateForm()).toMatch(/valid email/i);
    expect(result.current.invalidFields).toEqual(["email"]);

    act(() =>
      result.current.setCustomer({
        name: "",
        email: "amina@example.test",
        phone: "",
        province: "",
        city: "",
        address: "",
      }),
    );
    expect(result.current.validateForm()).toBeNull();
  });
});
