import type { StatusIncident } from "../../api/statusApi";
import type { NodeState, StatusPhase } from "./statusModel";

export type ServiceKey = "wrhse" | "ivana";
export type TileIcon =
  | "database"
  | "link"
  | "receipt"
  | "hold"
  | "mail"
  | "network"
  | "layers"
  | "coins"
  | "refresh";

export type TileId =
  | "db"
  | "payLink"
  | "orders"
  | "holds"
  | "email"
  | "idb"
  | "solana"
  | "evm"
  | "settle"
  | "checks";

export interface StatusTile {
  id: TileId;
  service: ServiceKey;
  icon: TileIcon;
  /** Incident codes (from that service's catalogue) that affect this part. */
  codes: readonly string[];
}

// What each service does, in parts a visitor can picture. A tile turns amber
// or red only when its service has an open incident with one of its codes, so
// every colour on the grid comes from what the service itself reported.
export const STATUS_TILES: readonly StatusTile[] = [
  {
    id: "db",
    service: "wrhse",
    icon: "database",
    codes: ["DATABASE_UNAVAILABLE"],
  },
  {
    id: "payLink",
    service: "wrhse",
    icon: "link",
    codes: ["PAYMENTS_SERVICE_UNREACHABLE", "PAYMENTS_SERVICE_SLOW"],
  },
  {
    id: "orders",
    service: "wrhse",
    icon: "receipt",
    codes: ["SETTLEMENT_NOT_APPLYING"],
  },
  {
    id: "holds",
    service: "wrhse",
    icon: "hold",
    codes: ["CHECKOUT_HOLDS_STALLED"],
  },
  {
    id: "email",
    service: "wrhse",
    icon: "mail",
    codes: ["EMAIL_DELIVERY_FAILING"],
  },
  {
    id: "idb",
    service: "ivana",
    icon: "database",
    codes: ["DATABASE_UNAVAILABLE"],
  },
  {
    id: "solana",
    service: "ivana",
    icon: "network",
    codes: ["SOLANA_NETWORK_SLOW", "SOLANA_NETWORK_UNAVAILABLE"],
  },
  {
    id: "evm",
    service: "ivana",
    icon: "layers",
    codes: ["EVM_GATEWAY_UNAVAILABLE"],
  },
  {
    id: "settle",
    service: "ivana",
    icon: "coins",
    codes: ["SETTLEMENT_DELAYED"],
  },
  {
    id: "checks",
    service: "ivana",
    icon: "refresh",
    codes: ["RECONCILIATION_STALLED"],
  },
];

const isOpen = (incident: StatusIncident) => !incident.resolvedAt;

/** The state one tile shows, from the phase of the status request. */
export function tileState(tile: StatusTile, phase: StatusPhase): NodeState {
  if (phase.kind === "loading") return "loading";
  if (phase.kind === "error") return "unknown";
  const service = phase.data[tile.service];
  if (service.state === "unknown") return "unknown";
  const hits = service.incidents.filter(
    (incident) => isOpen(incident) && tile.codes.includes(incident.code),
  );
  if (hits.some((incident) => incident.severity === "outage")) return "outage";
  return hits.length ? "degraded" : "operational";
}
