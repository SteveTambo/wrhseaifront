// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { describe, expect, it } from "vitest";
import { normalizeApiError } from "./apiError";

describe("normalizeApiError", () => {
  it("exposes the standard API error envelope to existing UI consumers", async () => {
    const error = {
      response: {
        data: {
          error: {
            code: "TICKET_ALREADY_REDEEMED",
            message: "This ticket has already been used.",
            details: { data: { id: 42 } },
          },
        },
      },
    };

    await expect(normalizeApiError(error)).rejects.toBe(error);
    expect(error.response.data.message).toBe(
      "This ticket has already been used.",
    );
    expect(error.response.data.code).toBe("TICKET_ALREADY_REDEEMED");
    expect(error.response.data.data).toEqual({ id: 42 });
    expect(error.response.data.error).toEqual({
      code: "TICKET_ALREADY_REDEEMED",
      message: "This ticket has already been used.",
      details: { data: { id: 42 } },
    });
  });

  it("leaves non-envelope errors unchanged", async () => {
    const error = { response: { data: { message: "Legacy response" } } };

    await expect(normalizeApiError(error)).rejects.toBe(error);
    expect(error.response.data).toEqual({ message: "Legacy response" });
  });

  it("keeps canonical fields when error details contain conflicting keys", async () => {
    const error = {
      response: {
        data: {
          error: {
            code: "SESSION_ENDED",
            message: "Please sign in again.",
            details: {
              code: "STALE_DETAILS",
              message: "Untrusted nested message",
            },
          },
        },
      },
    };

    await expect(normalizeApiError(error)).rejects.toBe(error);
    expect(error.response.data.code).toBe("SESSION_ENDED");
    expect(error.response.data.message).toBe("Please sign in again.");
  });
});
