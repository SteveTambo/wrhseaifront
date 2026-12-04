import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import AccountPayments from "./AccountPayments";
import type { setTenantPaymentConfig as SetTenantPaymentConfig } from "../../api/tenantConfigApi";

const setTenantPaymentConfig = vi.fn<typeof SetTenantPaymentConfig>();

vi.mock("../../api/tenantConfigApi", () => ({
  setTenantPaymentConfig: (
    ...args: Parameters<typeof SetTenantPaymentConfig>
  ) => setTenantPaymentConfig(...args),
}));

function expectMerchantVerificationLink() {
  const link = screen.getByRole("link", {
    name: "Complete verification in IVANA",
  });
  expect(link).toHaveAttribute(
    "href",
    "https://ivanabeta.habixgroup.top/merchant-verification",
  );
}

describe("AccountPayments", () => {
  beforeEach(() => vi.clearAllMocks());

  it("renders the payment connection form and hides the key by default", () => {
    render(
      <MemoryRouter>
        <AccountPayments />
      </MemoryRouter>,
    );
    const input = screen.getByLabelText("Tenant API key");
    expect(input).toHaveAttribute("type", "password");
    expect(
      screen.getByRole("button", { name: "Show key" }),
    ).toBeInTheDocument();
  });

  it("rejects short and invalid API keys before making a request", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AccountPayments />
      </MemoryRouter>,
    );
    const input = screen.getByLabelText("Tenant API key");

    await user.type(input, "too-short");
    await user.click(screen.getByRole("button", { name: "Save key" }));
    expect(await screen.findByText(/full tenant API key/)).toBeInTheDocument();
    expect(setTenantPaymentConfig).not.toHaveBeenCalled();

    await user.clear(input);
    await user.type(input, `${"a".repeat(40)}!`);
    await user.click(screen.getByRole("button", { name: "Save key" }));
    expect(await screen.findByText(/only contain letters/)).toBeInTheDocument();
    expect(setTenantPaymentConfig).not.toHaveBeenCalled();
  });

  it("trims a valid key, saves it, and shows the masked result", async () => {
    const user = userEvent.setup();
    setTenantPaymentConfig.mockResolvedValueOnce({
      tenantSlug: "acme",
      configured: true,
      paymentSetup: {
        status: "ready",
        ready: true,
        merchantVerification: {
          status: "UNDER_REVIEW",
          required: true,
          legacy: false,
        },
      },
      keyPreview: "abcd…wxyz",
      updatedAt: "2026-09-20T10:00:00.000Z",
    });
    render(
      <MemoryRouter>
        <AccountPayments />
      </MemoryRouter>,
    );

    const input = screen.getByLabelText("Tenant API key");
    await user.type(input, `  ${"A".repeat(43)}  `);
    await user.click(screen.getByRole("button", { name: "Save key" }));

    await waitFor(() =>
      expect(setTenantPaymentConfig).toHaveBeenCalledWith({
        tenantApiKey: "A".repeat(43),
      }),
    );
    expect(
      await screen.findByText(/treasury wallet are ready for payments/),
    ).toBeInTheDocument();
    expect(screen.getByText("Payments are ready")).toBeInTheDocument();
    expect(screen.getByText("Under manual review")).toBeInTheDocument();
    expectMerchantVerificationLink();
    expect(
      screen.getByRole("link", { name: "Continue to store setup" }),
    ).toBeInTheDocument();
    expect(screen.getByText("abcd…wxyz")).toBeInTheDocument();
    expect(
      screen.getByText("Tenant payments API key saved."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Rotate to a new key")).toBeInTheDocument();
  });

  it("toggles visibility without changing the entered key", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AccountPayments />
      </MemoryRouter>,
    );
    const input = screen.getByLabelText("Tenant API key");
    await user.type(input, "A".repeat(43));
    await user.click(screen.getByRole("button", { name: "Show key" }));
    expect(input).toHaveAttribute("type", "text");
    expect(
      screen.getByRole("button", { name: "Hide key" }),
    ).toBeInTheDocument();
    expect(input).toHaveValue("A".repeat(43));
  });

  it("shows the API error and re-enables the form after a failed save", async () => {
    const user = userEvent.setup();
    setTenantPaymentConfig.mockRejectedValueOnce({
      response: { data: { message: "Tenant rejected the key." } },
    });
    render(
      <MemoryRouter>
        <AccountPayments />
      </MemoryRouter>,
    );

    const input = screen.getByLabelText("Tenant API key");
    await user.type(input, "A".repeat(43));
    await user.click(screen.getByRole("button", { name: "Save key" }));

    expect(
      await screen.findByText("Tenant rejected the key."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save key" })).not.toBeDisabled();
  });

  it("explains when IVANA rejects a key that does not match a tenant", async () => {
    const user = userEvent.setup();
    setTenantPaymentConfig.mockRejectedValueOnce({
      response: { data: { message: "Invalid tenant API key." } },
    });
    render(
      <MemoryRouter>
        <AccountPayments />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText("Tenant API key"), "A".repeat(43));
    await user.click(screen.getByRole("button", { name: "Save key" }));

    expect(
      await screen.findByText(
        "That key does not match an IVANA tenant API key. Copy the tenant API key from IVANA and try again.",
      ),
    ).toBeInTheDocument();
  });

  it("recognizes the normalized invalid-key error code", async () => {
    const user = userEvent.setup();
    setTenantPaymentConfig.mockRejectedValueOnce({
      response: { data: { code: "INVALID_TENANT_API_KEY" } },
    });
    render(
      <MemoryRouter>
        <AccountPayments />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText("Tenant API key"), "A".repeat(43));
    await user.click(screen.getByRole("button", { name: "Save key" }));

    expect(
      await screen.findByText(/does not match an IVANA tenant API key/),
    ).toBeInTheDocument();
  });
});
