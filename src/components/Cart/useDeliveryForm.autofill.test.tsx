import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ConsumerDeliveryDetails } from "../../api/accountApi";
import useDeliveryForm from "./useDeliveryForm";

const mocks = vi.hoisted(() => ({
  detectCountry: vi.fn(),
  loadDeliveryLocations: vi.fn(),
  fetchDeliveryDetails: vi.fn(),
}));

vi.mock("../../api/accountApi", () => ({
  fetchConsumerDeliveryDetails: mocks.fetchDeliveryDetails,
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
vi.mock("../../lib/evmPending", () => ({
  readEvmAttempt: () => null,
}));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.detectCountry.mockResolvedValue("US");
  mocks.loadDeliveryLocations.mockResolvedValue({ states: [] });
});

describe("checkout area autofill", () => {
  it.each([
    ["food", false, true],
    ["cinema", true, false],
  ] as const)(
    "prefills only contact details for %s checkouts",
    async (_area, cinemaAttendance, foodOrder) => {
      mocks.fetchDeliveryDetails.mockResolvedValue({
        name: "Buyer",
        email: "buyer@example.com",
        phone: "555-0101",
        address: "1 Market Road",
        city: "Nairobi",
        province: "NBI",
        country: "KE",
        autofillCheckouts: true,
      });

      const { result } = renderHook(() =>
        useDeliveryForm({
          step: "details",
          detailsStep: "details",
          open: true,
          cinemaAttendance,
          foodOrder,
          consumerAccountId: "consumer-1",
        }),
      );

      await waitFor(() =>
        expect(result.current.customer.email).toBe("buyer@example.com"),
      );
      expect(result.current.customer).toEqual({
        name: "Buyer",
        email: "buyer@example.com",
        phone: "555-0101",
        address: "",
        city: "",
        province: "",
      });
      expect(result.current.detectedCountry).toBe("US");
      expect(mocks.loadDeliveryLocations).not.toHaveBeenCalled();
    },
  );

  it("shows loading progress while details load and marks completed autofill", async () => {
    let resolveProfile!: (profile: ConsumerDeliveryDetails) => void;
    mocks.fetchDeliveryDetails.mockImplementation(
      () =>
        new Promise<ConsumerDeliveryDetails>((resolve) => {
          resolveProfile = resolve;
        }),
    );

    const { result } = renderHook(() =>
      useDeliveryForm({
        step: "details",
        detailsStep: "details",
        open: true,
        cinemaAttendance: false,
        foodOrder: true,
        consumerAccountId: "consumer-1",
      }),
    );

    await waitFor(() =>
      expect(result.current.deliveryProfileLoading).toBe(true),
    );
    expect(result.current.deliveryProfileAutofilled).toBe(false);

    await act(async () => {
      resolveProfile({
        name: "Buyer",
        email: "buyer@example.com",
        phone: "555-0101",
        address: "1 Market Road",
        city: "Nairobi",
        province: "NBI",
        country: "KE",
        autofillCheckouts: true,
      });
    });

    await waitFor(() => {
      expect(result.current.deliveryProfileLoading).toBe(false);
      expect(result.current.deliveryProfileAutofilled).toBe(true);
    });
  });

  it("does not prefill when the saved preference is disabled", async () => {
    mocks.fetchDeliveryDetails.mockResolvedValue({
      name: "Buyer",
      email: "buyer@example.com",
      phone: "555-0101",
      address: "1 Market Road",
      city: "Nairobi",
      province: "NBI",
      country: "KE",
      autofillCheckouts: false,
    });

    const { result } = renderHook(() =>
      useDeliveryForm({
        step: "details",
        detailsStep: "details",
        open: true,
        cinemaAttendance: false,
        foodOrder: false,
        consumerAccountId: "consumer-1",
      }),
    );

    await waitFor(() =>
      expect(mocks.fetchDeliveryDetails).toHaveBeenCalledTimes(1),
    );
    expect(result.current.customer).toEqual({
      name: "",
      email: "",
      phone: "",
      province: "",
      city: "",
      address: "",
    });
    expect(result.current.detectedCountry).toBe("US");
  });
});
