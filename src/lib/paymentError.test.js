// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { describe, expect, it } from "vitest";
import { getPaymentErrorMessage } from "./paymentError";

describe("getPaymentErrorMessage", () => {
  it("explains that an invalid tenant key must be updated", () => {
    expect(
      getPaymentErrorMessage({
        response: {
          data: {
            error: {
              code: "INVALID_TENANT_API_KEY",
              message: "backend detail",
            },
          },
        },
      }),
    ).toMatch(/invalid or has been rotated/i);
  });

  it("supports the legacy string-shaped invalid-key response during rollout", () => {
    expect(
      getPaymentErrorMessage({
        response: { data: { error: "Invalid tenant API key." } },
      }),
    ).toMatch(/invalid or has been rotated/i);
  });

  it("preserves other backend messages", () => {
    expect(
      getPaymentErrorMessage({
        response: { data: { message: "No payment config." } },
      }),
    ).toBe("No payment config.");
  });

  it("explains when HBX is not configured", () => {
    expect(
      getPaymentErrorMessage({
        response: { data: { error: { code: "HBX_NOT_CONFIGURED" } } },
      }),
    ).toMatch(/HBX payments are not configured/i);
  });

  it("explains when the buyer has no HBX token account", () => {
    expect(
      getPaymentErrorMessage({
        response: {
          data: {
            error: {
              details: { message: "Associated token account not found" },
            },
          },
        },
      }),
    ).toMatch(/HBX token account/i);
  });
});
