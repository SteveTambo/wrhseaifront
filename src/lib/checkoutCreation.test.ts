import { describe, expect, it } from "vitest";
import { isUnstartedCheckoutRejection } from "./checkoutCreation";

describe("checkout creation certainty", () => {
  it.each([
    undefined,
    new Error("timeout"),
    { response: { status: 502 } },
    {
      response: {
        status: 400,
        data: { error: { code: "PAYMENT_INTENT_CREATE_FAILED" } },
      },
    },
    {
      response: {
        status: 409,
        data: { error: { code: "CINEMA_ATTEMPT_CONFLICT" } },
      },
    },
  ])(
    "retains attempts for uncertain provider outcomes or a still-held draft",
    (error) => {
      expect(isUnstartedCheckoutRejection(error)).toBe(false);
    },
  );
  it("permits a fresh request when cinema sales are disabled before taking any hold", () => {
    expect(
      isUnstartedCheckoutRejection({
        response: {
          status: 503,
          data: { error: { code: "CINEMA_SALES_DISABLED" } },
        },
      }),
    ).toBe(true);
  });
});
