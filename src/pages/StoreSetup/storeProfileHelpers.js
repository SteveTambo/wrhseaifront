export const RENEWAL_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

/** @param {string | number | Date} value */
export const formatFeeDate = (value) =>
  new Date(value).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

/** @param {any} store @param {any} form */
export function isUnchangedLegacyLocation(store, form) {
  return Boolean(
    store?.locationCountry &&
    store.locationCountry === form.locationCountry &&
    store.locationCity === form.locationCity.trim() &&
    !store.locationRegion &&
    !form.locationRegion,
  );
}
