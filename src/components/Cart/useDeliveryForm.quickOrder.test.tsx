import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import useDeliveryForm from "./useDeliveryForm";

const mocks = vi.hoisted(() => ({
  detectCountry: vi.fn(),
  loadDeliveryLocations: vi.fn(),
  fetchDeliveryDetails: vi.fn(),
  readEvmAttempt: vi.fn(
    (): { request: Record<string, unknown> } | null => null,
  ),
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
  readEvmAttempt: mocks.readEvmAttempt,
}));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.readEvmAttempt.mockReturnValue(null);
  mocks.loadDeliveryLocations.mockResolvedValue({ states: [] });
});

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

describe("useDeliveryForm saved delivery profile", () => {
  it("prefills a consumer's saved delivery details and uses its country", async () => {
    mocks.detectCountry.mockResolvedValue("US");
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
    mocks.loadDeliveryLocations.mockResolvedValue({
      states: [{ name: "Nairobi", isoCode: "NBI", cities: ["Nairobi"] }],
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
      expect(result.current.customer.address).toBe("1 Market Road"),
    );
    await waitFor(() => expect(result.current.detectedCountry).toBe("KE"));
    await waitFor(() => expect(result.current.cities).toEqual(["Nairobi"]));
    expect(mocks.fetchDeliveryDetails).toHaveBeenCalledTimes(1);
    expect(mocks.loadDeliveryLocations).toHaveBeenCalledWith("KE");
  });

  it("does not overwrite checkout details entered before the profile loads", async () => {
    let resolveProfile!: (profile: {
      name: string;
      email: string;
      phone: string;
      address: string;
      city: string;
      province: string;
      country: string;
      autofillCheckouts: boolean;
    }) => void;
    mocks.detectCountry.mockResolvedValue("KE");
    mocks.fetchDeliveryDetails.mockReturnValue(
      new Promise((resolve) => {
        resolveProfile = resolve;
      }),
    );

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

    act(() =>
      result.current.setCustomer({
        name: "Typed name",
        email: "",
        phone: "",
        province: "",
        city: "",
        address: "Typed address",
      }),
    );
    await act(async () => {
      resolveProfile({
        name: "Saved name",
        email: "saved@example.com",
        phone: "555-0101",
        address: "Saved address",
        city: "Nairobi",
        province: "NBI",
        country: "KE",
        autofillCheckouts: true,
      });
    });

    expect(result.current.customer).toEqual({
      name: "Typed name",
      email: "",
      phone: "",
      province: "",
      city: "",
      address: "Typed address",
    });
  });

  it("keeps the in-progress payment details and country ahead of saved details", async () => {
    mocks.detectCountry.mockResolvedValue("US");
    mocks.readEvmAttempt.mockReturnValue({
      request: {
        customer: {
          name: "Recovery name",
          email: "",
          phone: "",
          address: "Recovery address",
          city: "",
          province: "",
          country: "UG",
        },
      },
    });
    mocks.fetchDeliveryDetails.mockResolvedValue({
      name: "Saved name",
      email: "saved@example.com",
      phone: "555-0101",
      address: "Saved address",
      city: "Kampala",
      province: "C",
      country: "KE",
      autofillCheckouts: true,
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

    await waitFor(() => expect(result.current.detectedCountry).toBe("UG"));
    expect(result.current.customer.name).toBe("Recovery name");
    expect(result.current.customer.address).toBe("Recovery address");
    expect(result.current.customer.email).toBe("saved@example.com");
  });
});
