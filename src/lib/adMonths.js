// @ts-nocheck
// Advertising months are "YYYY-MM" calendar months on the Africa/Nairobi
// clock (wrhseapi lib/advertising.ts). Dates are shown in that zone too, so
// a merchant elsewhere sees the same boundaries the schedule uses.
const NAIROBI = "Africa/Nairobi";

export function monthLabel(month) {
  const [year, mm] = String(month).split("-").map(Number);
  if (!year || !mm) return String(month);
  return new Intl.DateTimeFormat("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, mm - 1, 1)));
}

export function nairobiDate(value) {
  if (!value) return "";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: NAIROBI,
  }).format(new Date(value));
}

// The last day a photo is shown: the end is the first instant after the month.
export function lastDisplayDay(endsAt) {
  return nairobiDate(new Date(new Date(endsAt).getTime() - 1));
}

export const DISPLAY_LABEL = {
  SCHEDULED: "Scheduled",
  LIVE: "Live",
  ENDED: "Ended",
};
export const PHOTO_LABEL = {
  PENDING: "In review",
  ACCEPTED: "Accepted",
  REJECTED: "Rejected",
};
