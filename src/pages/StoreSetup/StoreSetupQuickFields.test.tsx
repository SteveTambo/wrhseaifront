import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Area } from "../../api/marketplaceApi";
import { initialStoreProfileForm } from "./useStoreProfileDraft";
import StoreSetupQuickFields from "./StoreSetupQuickFields";

const areas: Area[] = [
  { id: 1, slug: "fashion", name: "Fashion" },
  { id: 2, slug: "events", name: "Events" },
];

describe("StoreSetupQuickFields", () => {
  it("collects store essentials without requiring branding or location", () => {
    const dispatchForm = vi.fn();
    const setField = vi.fn(() => vi.fn());

    render(
      <StoreSetupQuickFields
        form={initialStoreProfileForm}
        setField={setField}
        dispatchForm={dispatchForm}
        areas={areas}
        supportedCountries={["KE"]}
        getCountryName={() => "Kenya"}
      />,
    );

    expect(screen.getByRole("textbox", { name: "Store name" })).toBeRequired();
    expect(screen.getByRole("checkbox", { name: "Fashion" })).not.toBeChecked();
    expect(
      screen.getByText(/description, logo, banner and store location/i),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Logo")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Location country")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("checkbox", { name: "Fashion" }));
    expect(dispatchForm).toHaveBeenCalledWith({
      type: "area-slugs",
      value: ["fashion"],
    });
  });
});
