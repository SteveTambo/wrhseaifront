import type { AnalyticsScope } from "./analyticsTypes";

export const RANGE_OPTIONS = [
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
] as const;

export const SCOPE_OPTIONS: ReadonlyArray<{
  value: AnalyticsScope;
  label: string;
}> = [
  { value: "ALL", label: "All sales" },
  { value: "LOCAL", label: "Local" },
  { value: "GLOBAL", label: "Global" },
];

export const AREA_COLORS = [
  "#f05a47",
  "#f0a23b",
  "#168b68",
  "#2f6f91",
  "#7d5ca6",
  "#c25b83",
];
