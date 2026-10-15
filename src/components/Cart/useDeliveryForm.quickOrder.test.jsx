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
  const actual = /** @type {Record<string, unknown>} */ (
    await importOriginal()
  );
  return {
    ...actual,
    loadDeliveryLocations: mocks.loadDeliveryLocations,
  };
});
vi.mock("../../lib/evmPending", () => ({ readEvmAttempt: () => null }));

describe("useDeliveryForm food quick order", () => {
  it("needs only contact details and consent, without delivery eligibility or locations", async () => {
    mocks.detectCountry.mockResolvedValue("US");
    mocks.loadDeliveryLocations.mockResolvedValue({ states: [] });

    const { result } = renderHook(() =>
      useDeliveryForm({
        step: "details",
        detailsStep: "details",
        open: true,
        cinemaAttendance: false,
        foodOrder: true,
      }),
    );

    await waitFor(() => expect(result.current.countryEligible).toBe(true));
    expect(result.current.countryEligible).toBe(true);
    expect(result.current.missingFields.map(([field]) => field)).toEqual([
      "name",
      "email",
      "phone",
    ]);
    expect(mocks.loadDeliveryLocations).not.toHaveBeenCalled();

    act(() => {
      result.current.setCustomer({
        name: "Amina",
        email: "amina@example.test",
        phone: "+254700000000",
        province: "",
        city: "",
        address: "",
      });
      result.current.setConsentAccepted(true);
    });

    expect(result.current.validateForm()).toBeNull();
  });
});
