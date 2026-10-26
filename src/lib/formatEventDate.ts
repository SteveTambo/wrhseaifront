/**
 * An event's end date is a calendar day, stored as midnight UTC. Reading it in
 * the viewer's own time zone shows the day before anywhere west of UTC (an
 * event ending 1 November reads "31 October" in Sao Paulo), so it is always
 * formatted in UTC. Returns "" when there is no usable date.
 */
export function formatEventDate(
  value: string | Date | null | undefined,
  locale?: string | string[],
): string {
  if (value == null || value === "") return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(locale, { timeZone: "UTC" });
}
