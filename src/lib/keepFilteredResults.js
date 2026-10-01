// placeholderData for a filtered product list: while a new filter loads, keep
// showing the previous results, but only within the same store or area. A
// different store's products must never stand in for this one's.
//
// `params` is the current query's params object, the last element of the
// query key; `scopeKeys` are the params that identify the store or area.
/**
 * @param {Record<string, unknown>} params
 * @param {string[]} scopeKeys
 */
export function keepFilteredResults(params, scopeKeys) {
  /**
   * @template T
   * @param {T | undefined} previous
   * @param {{ queryKey: readonly unknown[] } | undefined} previousQuery
   * @returns {T | undefined}
   */
  return (previous, previousQuery) => {
    const previousParams = /** @type {Record<string, unknown> | undefined} */ (
      previousQuery?.queryKey?.at(-1)
    );
    if (!previous || !previousParams || typeof previousParams !== "object") {
      return undefined;
    }
    return scopeKeys.every((key) => previousParams[key] === params[key])
      ? previous
      : undefined;
  };
}
