import { describe, expect, it } from "vitest";
import type { AxiosError } from "axios";
import { normalizeApiError } from "./apiError";

function makeError(data: Record<string, unknown>) {
  return { response: { data } } as unknown as AxiosError<
    Record<string, unknown>
  >;
}

describe("normalizeApiError", () => {
  it("exposes the standard API error envelope to existing UI consumers", async () => {
    const error = makeError({
      error: {
        code: "TICKET_ALREADY_REDEEMED",
        message: "This ticket has already been used.",
        details: { data: { id: 42 } },
      },
    });

    await expect(normalizeApiError(error)).rejects.toBe(error);
    expect(error.response?.data.message).toBe(
      "This ticket has already been used.",
    );
    expect(error.response?.data.code).toBe("TICKET_ALREADY_REDEEMED");
    expect(error.response?.data.data).toEqual({ id: 42 });
    expect(error.response?.data.error).toEqual({
      code: "TICKET_ALREADY_REDEEMED",
      message: "This ticket has already been used.",
      details: { data: { id: 42 } },
    });
  });

  it("leaves non-envelope errors unchanged", async () => {
    const error = makeError({ message: "Legacy response" });

    await expect(normalizeApiError(error)).rejects.toBe(error);
    expect(error.response?.data).toEqual({ message: "Legacy response" });
  });

  it("preserves valid top-level fields omitted from the nested envelope", async () => {
    const error = makeError({
      message: "Top-level message",
      code: "TOP_LEVEL_CODE",
      error: { details: { retryable: true } },
    });

    await expect(normalizeApiError(error)).rejects.toBe(error);
    expect(error.response?.data.message).toBe("Top-level message");
    expect(error.response?.data.code).toBe("TOP_LEVEL_CODE");
  });

  it("keeps canonical fields when error details contain conflicting keys", async () => {
    const error = makeError({
      error: {
        code: "SESSION_ENDED",
        message: "Please sign in again.",
        details: {
          code: "STALE_DETAILS",
          message: "Untrusted nested message",
        },
      },
    });

    await expect(normalizeApiError(error)).rejects.toBe(error);
    expect(error.response?.data.code).toBe("SESSION_ENDED");
    expect(error.response?.data.message).toBe("Please sign in again.");
  });
});
