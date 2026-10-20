import type {
  ServiceState,
  StatusIncident,
  StatusResponse,
} from "../../api/statusApi";

export type NodeState = ServiceState | "loading";
export type BannerState =
  | "loading"
  | "operational"
  | "degraded"
  | "outage"
  | "unknown"
  | "ivanaUnknown";

export type StatusPhase =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "ready"; data: StatusResponse; fetchedAt: number };

// How bad a state is, for picking the colour of a link between two nodes.
const RANK: Record<NodeState, number> = {
  operational: 0,
  loading: 1,
  unknown: 1,
  degraded: 2,
  outage: 3,
};

export function nodeStates(phase: StatusPhase): {
  wrhse: NodeState;
  ivana: NodeState;
} {
  if (phase.kind === "loading") return { wrhse: "loading", ivana: "loading" };
  if (phase.kind === "error") return { wrhse: "unknown", ivana: "unknown" };
  return { wrhse: phase.data.wrhse.state, ivana: phase.data.ivana.state };
}

export function bannerState(phase: StatusPhase): BannerState {
  if (phase.kind === "loading") return "loading";
  if (phase.kind === "error") return "unknown";
  const { wrhse, ivana } = phase.data;
  if (wrhse.state === "outage" || ivana.state === "outage") return "outage";
  if (wrhse.state === "degraded" || ivana.state === "degraded")
    return "degraded";
  if (ivana.state === "unknown") return "ivanaUnknown";
  return "operational";
}

/** The state a link between two nodes shows: the worse of the two. */
export function linkState(a: NodeState, b: NodeState): NodeState {
  return RANK[a] >= RANK[b] ? a : b;
}

// Open problems first, worst first, then newest first.
export function sortIncidents(incidents: StatusIncident[]): StatusIncident[] {
  const weight = (item: StatusIncident) =>
    (item.resolvedAt ? 0 : 2) + (item.severity === "outage" ? 1 : 0);
  return [...incidents].sort(
    (a, b) =>
      weight(b) - weight(a) ||
      (Date.parse(b.since) || 0) - (Date.parse(a.since) || 0),
  );
}

const UNITS: Array<[Intl.RelativeTimeFormatUnit, number]> = [
  ["day", 86_400],
  ["hour", 3_600],
  ["minute", 60],
];

/** "5 minutes ago", in the page language. Empty when the date is invalid. */
export function relativeTime(iso: string, now: number, locale: string) {
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return "";
  const seconds = Math.max(0, Math.round((now - then) / 1000));
  let formatter: Intl.RelativeTimeFormat;
  try {
    formatter = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  } catch {
    formatter = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  }
  for (const [unit, size] of UNITS) {
    if (seconds >= size)
      return formatter.format(-Math.floor(seconds / size), unit);
  }
  return formatter.format(0, "second");
}
