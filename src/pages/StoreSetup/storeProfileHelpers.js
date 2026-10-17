export const RENEWAL_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

/** @param {string | number | Date | null | undefined} value */
export const formatFeeDate = (value) =>
  value
    ? new Date(value).toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "";

/**
 * @param {{ locationCountry?: string | null, locationCity?: string | null, locationRegion?: string | null } | null} store
 * @param {{ locationCountry: string, locationCity: string, locationRegion: string }} form
 */
export function isUnchangedLegacyLocation(store, form) {
  return Boolean(
    store?.locationCountry &&
    store.locationCountry === form.locationCountry &&
    store.locationCity === form.locationCity.trim() &&
    !store.locationRegion &&
    !form.locationRegion,
  );
}
