import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import StoreProfileDetailsSettings from "./StoreProfileDetailsSettings";
import { initialStoreProfileForm } from "./useStoreProfileDraft";

function makeProps(): Parameters<typeof StoreProfileDetailsSettings>[0] {
  return {
    profileTab: "details",
    form: {
      ...initialStoreProfileForm,
      shippingScope: "LOCAL",
      country: "KE",
      isPublic: true,
      acceptsDonations: true,
      donationReason: "Community support",
    },
    dispatchForm: vi.fn(),
    setField: () => () => {},
    store: { id: "store-1" },
    visibilityHint: "Buyers can find your store.",
    storeLink: { kind: "public", url: "https://wrhse.top/store/shop-a" },
    showQrCode: vi.fn(),
    supportedCountries: ["KE"],
    getCountryName: (code) => (code === "KE" ? "Kenya" : code),
  };
}

describe("StoreProfileDetailsSettings", () => {
  it("renders the shipping, visibility, donation and public-link controls", () => {
    render(<StoreProfileDetailsSettings {...makeProps()} />);

    expect(screen.getByText("Where you deliver")).toBeInTheDocument();
    expect(screen.getByText("How buyers find you")).toBeInTheDocument();
    expect(
      screen.getByText("A little support goes a long way"),
    ).toBeInTheDocument();
    expect(
      screen.getByDisplayValue("https://wrhse.top/store/shop-a"),
    ).toBeInTheDocument();
    expect(screen.getByText("Buyers can find your store.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "QR code" })).toBeInTheDocument();
  });

  it("copies the public store link and opens the QR dialog", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    const props = makeProps();
    render(<StoreProfileDetailsSettings {...props} />);

    fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    fireEvent.click(screen.getByRole("button", { name: "QR code" }));

    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith("https://wrhse.top/store/shop-a"),
    );
    expect(props.showQrCode).toHaveBeenCalledOnce();
  });
});
