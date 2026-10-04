// @ts-nocheck
import { useState, useCallback, useRef, useEffect } from "react";

/**
 * Wraps an async action in { loading, error, success, reset } state with a
 * stable `run` function.
 *
 * @param {Function} fn      The async action; receives run()'s arguments.
 * @param {object}  [opts]
 * @param {string}  [opts.fallback]   Error shown when the server gives none.
 * @param {Function} [opts.onSuccess] Called with the result on success.
 * @param {Function} [opts.onError]   Called with (err, message) on failure.
 *
 * @returns {[run, state]}
 *   run(...args): starts the action; ignored while one is running.
 *   state.loading, state.error (message or null), state.success (result,
 *   `true` for void actions, or null), state.reset() clears error/success.
 *
 * Error message: err.response.data.message, then err.message, then
 * opts.fallback.
 */
export function useAsyncAction(
  fn,
  {
    fallback = "Something went wrong. Please try again.",
    onSuccess,
    onError,
  } = {},
) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  // Always holds the latest fn/callback so `run` never needs to be
  // re-created just because an inline closure changed identity on re-render.
  const fnRef = useRef(fn);
  useEffect(() => {
    fnRef.current = fn;
  });

  const onSuccessRef = useRef(onSuccess);
  useEffect(() => {
    onSuccessRef.current = onSuccess;
  });

  const onErrorRef = useRef(onError);
  useEffect(() => {
    onErrorRef.current = onError;
  });

  // Avoid setState after unmount.
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // No-op guard set synchronously before any `await`, so a second run() call
  // that arrives before the first resolves sees it immediately.
  const inFlightRef = useRef(false);

  const run = useCallback(
    async (...args) => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;

      if (mountedRef.current) {
        setLoading(true);
        setError(null);
        setSuccess(null);
      }

      try {
        const result = await fnRef.current(...args);
        if (mountedRef.current) {
          // `undefined` is indistinguishable from "no result yet"; use `true`
          // as a sentinel for void actions so callers can still branch on
          // `if (state.success)`.
          setSuccess(result !== undefined ? result : true);
          setLoading(false);
        }
        if (mountedRef.current) onSuccessRef.current?.(result);
      } catch (err) {
        const message =
          err?.response?.data?.message || err?.message || fallback;
        if (mountedRef.current) {
          setError(message);
          setLoading(false);
        }
        if (mountedRef.current) onErrorRef.current?.(err, message);
      } finally {
        inFlightRef.current = false;
      }
    },
    [fallback],
  ); // fallback is a primitive, so safe as a dependency

  const reset = useCallback(() => {
    if (mountedRef.current) {
      setLoading(false);
      setError(null);
      setSuccess(null);
    }
    inFlightRef.current = false;
  }, []);

  return [run, { loading, error, success, reset }];
}
