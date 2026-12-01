import { describe, expect, it } from "vitest";
import type { AxiosError } from "axios";
import { getPaymentErrorMessage } from "./paymentError";

const apiError = (data: unknown) =>
  ({ response: { data } }) as unknown as AxiosError<unknown>;

describe("getPaymentErrorMessage", () => {
  it("explains that an invalid tenant key must be updated", () => {
    expect(
      getPaymentErrorMessage(
        apiError({
          error: {
            code: "INVALID_TENANT_API_KEY",
            message: "backend detail",
          },
        }),
      ),
    ).toMatch(/invalid or has been rotated/i);
  });

  it("supports the legacy string-shaped invalid-key response during rollout", () => {
    expect(
      getPaymentErrorMessage(apiError({ error: "Invalid tenant API key." })),
    ).toMatch(/invalid or has been rotated/i);
  });

  it("preserves other backend messages", () => {
    expect(
      getPaymentErrorMessage(apiError({ message: "No payment config." })),
    ).toBe("No payment config.");
  });

  it("keeps the legacy HBX configuration string handling", () => {
    expect(
      getPaymentErrorMessage(
        apiError({ error: "HBX payments are not configured for this store." }),
      ),
    ).toMatch(/HBX payments are not configured/i);
  });

  it("uses the current SOL fee message for IVANA's stable funding code", () => {
    expect(
      getPaymentErrorMessage(apiError({ error: { code: "INSUFFICIENT_SOL" } })),
    ).toMatch(/small amount of SOL.*network fee/i);
  });

  it("maps the stable HBX token-account code", () => {
    expect(
      getPaymentErrorMessage(
        apiError({ error: { code: "HBX_TOKEN_ACCOUNT_REQUIRED" } }),
      ),
    ).toBe(
      "This wallet does not have an HBX token account yet. Create or fund the HBX token account, then try again.",
    );
  });

  it("explains when the buyer has no HBX token account", () => {
    expect(
      getPaymentErrorMessage(
        apiError({
          error: {
            details: { message: "Associated token account not found" },
          },
        }),
      ),
    ).toMatch(/HBX token account/i);
  });

  it("preserves the fallback for malformed and unknown errors", () => {
    expect(
      getPaymentErrorMessage(apiError({ error: null, code: "UNKNOWN" })),
    ).toBe("Could not verify eligibility. Please try again.");
    expect(
      getPaymentErrorMessage(
        apiError({ error: { code: "UNKNOWN" }, message: "Backend detail." }),
      ),
    ).toBe("Backend detail.");
  });
});
