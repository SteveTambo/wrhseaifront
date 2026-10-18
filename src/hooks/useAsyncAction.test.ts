import { describe, it, expect, vi } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useAsyncAction } from "./useAsyncAction";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** A resolved promise that represents a plain API error response. */
function apiError(message: string) {
  return Object.assign(new Error(), { response: { data: { message } } });
}

describe("useAsyncAction", () => {
  // ── Initial state ────────────────────────────────────────────────────────

  it("starts with all state null / false", () => {
    const { result } = renderHook(() => useAsyncAction(vi.fn()));
    const [, state] = result.current;
    expect(state.loading).toBe(false);
    expect(state.error).toBeNull();
    expect(state.success).toBeNull();
  });

  // ── Success path ─────────────────────────────────────────────────────────

  it("sets loading true while the action runs, clears it on success", async () => {
    let resolve!: (value: unknown) => void;
    const fn = () =>
      new Promise((r) => {
        resolve = r;
      });
    const { result } = renderHook(() => useAsyncAction(fn));

    // Start the action without awaiting — we want to inspect mid-flight state.
    act(() => {
      result.current[0]();
    });
    expect(result.current[1].loading).toBe(true);

    // Resolve and wait for state updates.
    await act(async () => {
      resolve("done");
    });
    expect(result.current[1].loading).toBe(false);
    expect(result.current[1].success).toBe("done");
    expect(result.current[1].error).toBeNull();
  });

  it("uses true as a success sentinel for void (undefined) actions", async () => {
    const fn = async () => {}; // returns undefined
    const { result } = renderHook(() => useAsyncAction(fn));
    await act(async () => {
      await result.current[0]();
    });
    expect(result.current[1].success).toBe(true);
  });

  // ── Error path ───────────────────────────────────────────────────────────

  it("sets error from err.response.data.message and clears loading", async () => {
    const fn = async () => {
      throw apiError("Server said no.");
    };
    const { result } = renderHook(() =>
      useAsyncAction(fn, { fallback: "Generic fallback." }),
    );
    await act(async () => {
      await result.current[0]();
    });
    expect(result.current[1].loading).toBe(false);
    expect(result.current[1].error).toBe("Server said no.");
    expect(result.current[1].success).toBeNull();
  });

  it("falls back to err.message when response carries no message", async () => {
    const fn = async () => {
      throw new Error("Validation failed.");
    };
    const { result } = renderHook(() => useAsyncAction(fn));
    await act(async () => {
      await result.current[0]();
    });
    expect(result.current[1].error).toBe("Validation failed.");
  });

  it("falls back to opts.fallback when neither response nor message is present", async () => {
    const fn = async () => {
      const e = new Error();
      e.message = "";
      throw e;
    };
    const { result } = renderHook(() =>
      useAsyncAction(fn, { fallback: "Custom fallback." }),
    );
    await act(async () => {
      await result.current[0]();
    });
    expect(result.current[1].error).toBe("Custom fallback.");
  });

  // ── State lifecycle ──────────────────────────────────────────────────────

  it("clears previous error and success at the start of a new run", async () => {
    let shouldFail = true;
    const fn = async () => {
      if (shouldFail) throw new Error("First error.");
      return "OK";
    };
    const { result } = renderHook(() => useAsyncAction(fn));

    await act(async () => {
      await result.current[0]();
    });
    expect(result.current[1].error).toBe("First error.");

    shouldFail = false;
    await act(async () => {
      await result.current[0]();
    });
    expect(result.current[1].error).toBeNull();
    expect(result.current[1].success).toBe("OK");
  });

  // ── No-op guard ──────────────────────────────────────────────────────────

  it("no-ops a second run() while the first is in flight", async () => {
    // Controlled promise so we can hold the first call open while firing a
    // second one, then verify fn was only called once total.
    let resolveFirst!: (value: unknown) => void;
    const fn = vi.fn().mockImplementationOnce(
      () =>
        new Promise((r) => {
          resolveFirst = r;
        }),
    );

    const { result } = renderHook(() => useAsyncAction(fn));
    const [run] = result.current;

    // First call — in flight.
    act(() => {
      run();
    });
    expect(fn).toHaveBeenCalledTimes(1);

    // Second call while the first is still pending — must be a no-op.
    act(() => {
      run();
    });
    expect(fn).toHaveBeenCalledTimes(1);

    // Clean up: let the first call finish.
    await act(async () => {
      resolveFirst("done");
    });
  });

  it("accepts a subsequent run() once the first has settled", async () => {
    const fn = vi.fn().mockResolvedValue("ok");
    const { result } = renderHook(() => useAsyncAction(fn));
    const [run] = result.current;

    await act(async () => {
      await run();
    });
    await act(async () => {
      await run();
    });

    expect(fn).toHaveBeenCalledTimes(2);
  });

  // ── Callbacks ────────────────────────────────────────────────────────────

  it("fires onSuccess with the resolved value", async () => {
    const onSuccess = vi.fn();
    const { result } = renderHook(() =>
      useAsyncAction(async () => "result-value", { onSuccess }),
    );
    await act(async () => {
      await result.current[0]();
    });
    expect(onSuccess).toHaveBeenCalledWith("result-value");
  });

  it("fires onError with (err, extractedMessage)", async () => {
    const onError = vi.fn();
    const fn = async () => {
      throw apiError("API error");
    };
    const { result } = renderHook(() => useAsyncAction(fn, { onError }));
    await act(async () => {
      await result.current[0]();
    });
    expect(onError).toHaveBeenCalledWith(expect.any(Error), "API error");
  });

  // ── reset() ──────────────────────────────────────────────────────────────

  it("reset() clears error and success without running the action", async () => {
    const fn = async () => {
      throw new Error("oops");
    };
    const { result } = renderHook(() => useAsyncAction(fn));

    await act(async () => {
      await result.current[0]();
    });
    expect(result.current[1].error).toBeTruthy();

    act(() => {
      result.current[1].reset();
    });
    expect(result.current[1].error).toBeNull();
    expect(result.current[1].success).toBeNull();
    expect(result.current[1].loading).toBe(false);
  });

  it("reset() allows a subsequent run() to fire even if the previous call never resolved", async () => {
    // Scenario: action was left in-flight, then reset() was called
    // (e.g. dialog closed mid-request). run() should work again after reset().
    let resolveFirst!: (value: unknown) => void;
    const fn = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise((r) => {
            resolveFirst = r;
          }),
      )
      .mockResolvedValue("ok");

    const { result } = renderHook(() => useAsyncAction(fn));
    act(() => {
      result.current[0]();
    }); // start, stays in flight

    act(() => {
      result.current[1].reset();
    }); // force-clear

    await act(async () => {
      await result.current[0]();
    }); // second call should run
    expect(fn).toHaveBeenCalledTimes(2);

    // Resolve the dangling first call — no state update should occur.
    await act(async () => {
      resolveFirst("ignored");
    });
  });

  // ── Stable reference ─────────────────────────────────────────────────────

  it("run() is the same reference across re-renders", async () => {
    const { result, rerender } = renderHook(() =>
      useAsyncAction(async () => "ok"),
    );
    const runBefore = result.current[0];
    rerender();
    expect(result.current[0]).toBe(runBefore);
  });

  // ── Unmount safety ───────────────────────────────────────────────────────

  it("does not call setState after the component unmounts", async () => {
    // React 18 no longer warns on post-unmount setState, but we can still
    // verify no exception is thrown by completing the action after unmount.
    let resolve!: (value: unknown) => void;
    const fn = () =>
      new Promise((r) => {
        resolve = r;
      });
    const { result, unmount } = renderHook(() => useAsyncAction(fn));

    act(() => {
      result.current[0]();
    });
    unmount();

    // Resolving after unmount must not throw.
    await expect(
      act(async () => {
        resolve("done");
      }),
    ).resolves.not.toThrow();
  });
});

describe("useAsyncAction reset during a run", () => {
  it("ignores a run that reset() abandoned and keeps the newer run's state", async () => {
    let resolveFirst!: (value: unknown) => void;
    const fn = vi
      .fn()
      .mockImplementationOnce(
        () => new Promise((resolve) => (resolveFirst = resolve)),
      )
      .mockImplementationOnce(() => new Promise(() => {}));
    const onSuccess = vi.fn();
    const { result } = renderHook(() => useAsyncAction(fn, { onSuccess }));

    act(() => {
      result.current[0]();
    });
    act(() => result.current[1].reset());
    act(() => {
      result.current[0]();
    });
    expect(result.current[1].loading).toBe(true);

    await act(async () => resolveFirst("stale"));

    expect(onSuccess).not.toHaveBeenCalled();
    expect(result.current[1].success).toBeNull();
    expect(result.current[1].loading).toBe(true);
    // The abandoned run's finally must not unlock the guard mid-run.
    act(() => {
      result.current[0]();
    });
    expect(fn).toHaveBeenCalledTimes(2);
  });
});
