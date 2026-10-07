import { describe, expect, it } from "vitest";
import {
  asPaymentError,
  toBuiltPaymentTransaction,
  toVerifyPaymentResult,
} from "./paymentTypes";

describe("toVerifyPaymentResult", () => {
  it("counts only a literal true as paid", () => {
    expect(toVerifyPaymentResult({ success: true })).toEqual({ success: true });
    for (const success of ["true", 1, "false", null, undefined]) {
      expect(toVerifyPaymentResult({ success }).success).toBe(false);
    }
    expect(toVerifyPaymentResult(null).success).toBe(false);
    expect(toVerifyPaymentResult("ok").success).toBe(false);
  });

  it("keeps the amount the service recorded as paid, only when it is a positive number", () => {
    expect(toVerifyPaymentResult({ success: true, totalPaid: 35.28 })).toEqual({
      success: true,
      totalPaid: 35.28,
    });
    for (const totalPaid of ["35.28", 0, -2, NaN, null]) {
      expect(toVerifyPaymentResult({ success: true, totalPaid })).toEqual({
        success: true,
      });
    }
  });

  it("keeps a string message and drops anything else", () => {
    expect(
      toVerifyPaymentResult({ success: false, message: "Not settled" }),
    ).toEqual({ success: false, message: "Not settled" });
    expect(
      toVerifyPaymentResult({ success: false, message: { x: 1 } }),
    ).toEqual({ success: false });
  });
});

describe("toBuiltPaymentTransaction", () => {
  it("binds the build to the intent it was requested for", () => {
    expect(
      toBuiltPaymentTransaction("intent-1", {
        intentId: "someone-else",
        orderId: "order-1",
        transaction: "AQID",
      }),
    ).toMatchObject({
      intentId: "intent-1",
      orderId: "order-1",
      transaction: "AQID",
    });
  });

  it("refuses a response with nothing to sign", () => {
    for (const data of [{}, { transaction: "" }, { transaction: 5 }, null]) {
      expect(() => toBuiltPaymentTransaction("intent-1", data)).toThrow(
        "no transaction to sign",
      );
    }
  });
});

describe("asPaymentError", () => {
  it("keeps a wallet rejection's code on a real Error", () => {
    const error = asPaymentError({ code: 4001, message: "User rejected" });
    expect(error).toBeInstanceOf(Error);
    expect(error.code).toBe(4001);
    expect(error.message).toBe("User rejected");
  });
});
