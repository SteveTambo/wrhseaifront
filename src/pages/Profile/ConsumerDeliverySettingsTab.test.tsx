import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const mocks = vi.hoisted(() => ({
  fetch: vi.fn(),
  save: vi.fn(),
  loadLocations: vi.fn(),
}));

vi.mock("../../api/accountApi", () => ({
  fetchConsumerDeliveryDetails: mocks.fetch,
  saveConsumerDeliveryDetails: mocks.save,
}));
vi.mock("../../lib/deliveryLocations", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return { ...actual, loadDeliveryLocations: mocks.loadLocations };
});

import ConsumerDeliverySettingsTab from "./ConsumerDeliverySettingsTab";

const savedDetails = {
  name: "Buyer",
  email: "buyer@example.com",
  phone: "555-0101",
  address: "1 Market Road",
  city: "Nairobi",
  province: "NBI",
  country: "KE",
  autofillCheckouts: true,
};

beforeEach(() => {
  vi.resetAllMocks();
  mocks.loadLocations.mockResolvedValue({
    states: [{ name: "Nairobi", isoCode: "NBI", cities: ["Nairobi"] }],
  });
});

describe("ConsumerDeliverySettingsTab", () => {
  it("loads, saves, and clears the consumer's checkout details", async () => {
    mocks.fetch.mockResolvedValue(savedDetails);
    mocks.save.mockImplementation(async (details) => details);

    render(<ConsumerDeliverySettingsTab />);

    const address = await screen.findByLabelText("Street address");
    expect(address).toHaveValue("1 Market Road");
    expect(mocks.loadLocations).toHaveBeenCalledWith("KE");
    const autofill = screen.getByRole("checkbox", {
      name: /Autofill all WRHSE checkouts/,
    });
    expect(autofill).toBeChecked();
    fireEvent.click(autofill);

    fireEvent.change(address, { target: { value: "2 New Road" } });
    fireEvent.click(
      screen.getByRole("button", { name: "Save delivery details" }),
    );
    await waitFor(() =>
      expect(mocks.save).toHaveBeenCalledWith({
        ...savedDetails,
        address: "2 New Road",
        autofillCheckouts: false,
      }),
    );
    expect(
      await screen.findByText("Delivery details saved."),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Clear saved details" }),
    );
    await waitFor(() =>
      expect(mocks.save).toHaveBeenLastCalledWith({
        name: "",
        email: "",
        phone: "",
        address: "",
        city: "",
        province: "",
        country: "",
        autofillCheckouts: false,
      }),
    );
  });

  it("does not render a save form when saved details fail to load", async () => {
    mocks.fetch.mockRejectedValue(new Error("network unavailable"));

    render(<ConsumerDeliverySettingsTab />);

    expect(
      await screen.findByText("Could not load your saved delivery details."),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Save delivery details" }),
    ).toBeNull();
  });

  it("validates an optional email before saving", async () => {
    mocks.fetch.mockResolvedValue({
      name: "",
      email: "",
      phone: "",
      address: "",
      city: "",
      province: "",
      country: "",
      autofillCheckouts: true,
    });

    render(<ConsumerDeliverySettingsTab />);

    const email = await screen.findByLabelText("Email for order updates");
    fireEvent.change(email, { target: { value: "invalid" } });
    fireEvent.click(
      screen.getByRole("button", { name: "Save delivery details" }),
    );

    expect(
      await screen.findByText("Enter a valid email address."),
    ).toBeInTheDocument();
    expect(mocks.save).not.toHaveBeenCalled();
  });
});
