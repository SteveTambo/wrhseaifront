import { describe, it, expect } from "vitest";
import { queryClient } from "./queryClient";

const queries = queryClient.getDefaultOptions().queries ?? {};
const retry = /** @type {(count: number, error: unknown) => boolean} */ (
  queries.retry
);

describe("query defaults", () => {
  it("retries a plain failure once", () => {
    expect(retry(0, new Error("boom"))).toBe(true);
    expect(retry(1, new Error("boom"))).toBe(false);
  });

  it("does not retry a request httpRetry already retried or waited out", () => {
    expect(retry(0, { config: { _retryCount: 2 } })).toBe(false);
    expect(retry(0, { config: { _waking: true } })).toBe(false);
  });

  it("runs queries while offline so a page can show its retry state", () => {
    expect(queries.networkMode).toBe("always");
  });
});
