// placeholderData for a filtered product list: while a new filter loads, keep
// showing the previous results, but only within the same store or area. A
// different store's products must never stand in for this one's.
//
// `params` is the current query's params object, the last element of the
// query key; `scopeKeys` are the params that identify the store or area.
export function keepFilteredResults(
  params: Record<string, unknown>,
  scopeKeys: string[],
) {
  return <T>(
    previous: T | undefined,
    previousQuery: { queryKey: readonly unknown[] } | undefined,
  ): T | undefined => {
    const previousParams = previousQuery?.queryKey?.at(-1) as
      Record<string, unknown> | undefined;
    if (!previous || !previousParams || typeof previousParams !== "object") {
      return undefined;
    }
    return scopeKeys.every((key) => previousParams[key] === params[key])
      ? previous
      : undefined;
  };
}
