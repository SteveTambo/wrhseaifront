// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { useState, useCallback, useRef, useEffect } from "react";

/**
 * Wraps an async mutation (submit / delete / add / remove) in a consistent
 * { loading, error, success, reset } state object plus a stable `run` trigger.
 *
 * @param {Function} fn      The async action. Receives whatever args run() is
 *                           called with and may return any value.
 * @param {object}  [opts]
 * @param {string}  [opts.fallback]   Error string shown when the server gives none.
 * @param {Function} [opts.onSuccess] Called with the resolved value after success.
 * @param {Function} [opts.onError]   Called with (err, extractedMessage) on failure.
 *
 * @returns {[run, state]}
 *   run(...args)   — triggers the action; no-ops if one is already in flight.
 *   state.loading  — true while the action is in flight.
 *   state.error    — extracted error message string, or null.
 *   state.success  — resolved value (or `true` for void actions), or null.
 *   state.reset()  — clears error/success without running the action, e.g.
 *                    when a dialog is dismissed before the user retries.
 *
 * Error message extraction order:
 *   1. err.response.data.message  — normalised API error (see lib/apiError.js)
 *   2. err.message                — client-side validation throw or plain Error
 *   3. opts.fallback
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

  // Guards against setState after unmount — relevant when an action resolves
  // after the component that owns it has already been removed from the tree.
  const mountedRef = useRef(true);
  useEffect(
    () => () => {
      mountedRef.current = false;
    },
    [],
  );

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
        onSuccessRef.current?.(result);
      } catch (err) {
        const message =
          err?.response?.data?.message || err?.message || fallback;
        if (mountedRef.current) {
          setError(message);
          setLoading(false);
        }
        onErrorRef.current?.(err, message);
      } finally {
        inFlightRef.current = false;
      }
    },
    [fallback],
  ); // fallback is a primitive — safe in the dependency array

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
