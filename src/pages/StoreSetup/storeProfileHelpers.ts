export const RENEWAL_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

export const formatFeeDate = (
  value: string | number | Date | null | undefined,
) =>
  value
    ? new Date(value).toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "";

export function isUnchangedLegacyLocation(
  store: {
    locationCountry?: string | null;
    locationCity?: string | null;
    locationRegion?: string | null;
  } | null,
  form: {
    locationCountry: string;
    locationCity: string;
    locationRegion: string;
  },
) {
  return Boolean(
    store?.locationCountry &&
    store.locationCountry === form.locationCountry &&
    store.locationCity === form.locationCity.trim() &&
    !store.locationRegion &&
    !form.locationRegion,
  );
}
