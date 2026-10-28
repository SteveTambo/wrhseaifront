import i18n from "../i18n";
// Advertising months are "YYYY-MM" calendar months on the Africa/Nairobi
// clock (wrhseapi lib/advertising.ts). Dates are shown in that zone too, so
// a merchant elsewhere sees the same boundaries the schedule uses.
const NAIROBI = "Africa/Nairobi";

export function monthLabel(month: string): string {
  const [year, mm] = String(month).split("-").map(Number);
  if (!year || !mm) return String(month);
  return new Intl.DateTimeFormat("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, mm - 1, 1)));
}

export function nairobiDate(
  value: string | number | Date | null | undefined,
): string {
  if (!value) return "";
  const date = new Date(value instanceof Date ? value.getTime() : value);
  if (!Number.isFinite(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: NAIROBI,
  }).format(date);
}

// The last day a photo is shown: the end is the first instant after the month.
export function lastDisplayDay(endsAt: string | number | Date): string {
  const timestamp =
    endsAt instanceof Date ? endsAt.getTime() : new Date(endsAt).getTime();
  return nairobiDate(new Date(timestamp - 1));
}

export const DISPLAY_LABEL = {
  get SCHEDULED() {
    return i18n.t("ads.display.SCHEDULED");
  },
  get LIVE() {
    return i18n.t("ads.display.LIVE");
  },
  get ENDED() {
    return i18n.t("ads.display.ENDED");
  },
};
export const PHOTO_LABEL = {
  get PENDING() {
    return i18n.t("ads.photoStatus.PENDING");
  },
  get ACCEPTED() {
    return i18n.t("ads.photoStatus.ACCEPTED");
  },
  get REJECTED() {
    return i18n.t("ads.photoStatus.REJECTED");
  },
};
