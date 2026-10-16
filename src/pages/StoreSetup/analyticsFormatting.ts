import { formatUsdc } from "../../lib/money";

const DATE_FORMAT = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
});

export function money(value: number | string | null | undefined): string {
  return `$${formatUsdc(Number(value) || 0)}`;
}

export function formatDate(value: Date): string {
  return DATE_FORMAT.format(value);
}

export function changeLabel(
  current: number | undefined,
  previous: number | undefined,
): string {
  const currentValue = Number(current) || 0;
  const previousValue = Number(previous) || 0;
  if (!previousValue) {
    return currentValue ? "New in this period" : "No activity yet";
  }
  const percent = Math.round(
    ((currentValue - previousValue) / previousValue) * 100,
  );
  if (!percent) return "Even with prior period";
  return `${percent > 0 ? "+" : ""}${percent}% vs prior period`;
}
