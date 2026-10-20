import type { ReactNode } from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import type { NodeState, StatusPhase } from "./statusModel";
import {
  STATUS_TILES,
  tileState,
  type ServiceKey,
  type TileIcon,
} from "./statusTiles";

const ICON_PROPS = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
  focusable: false,
} as const;

const ICONS: Record<TileIcon, ReactNode> = {
  database: (
    <svg {...ICON_PROPS}>
      <ellipse cx="12" cy="6" rx="7" ry="2.8" />
      <path d="M5 6v6c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8V6" />
      <path d="M5 12v6c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8v-6" />
    </svg>
  ),
  link: (
    <svg {...ICON_PROPS}>
      <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
      <path d="M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1" />
    </svg>
  ),
  receipt: (
    <svg {...ICON_PROPS}>
      <path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3z" />
      <path d="M9 8h6M9 12h6" />
    </svg>
  ),
  hold: (
    <svg {...ICON_PROPS}>
      <path d="M7 3h10M7 21h10" />
      <path d="M8 3v3.5L12 12l-4 5.5V21M16 3v3.5L12 12l4 5.5V21" />
    </svg>
  ),
  mail: (
    <svg {...ICON_PROPS}>
      <rect x="3" y="5.5" width="18" height="13" rx="2.5" />
      <path d="M4 7.5l8 5.5 8-5.5" />
    </svg>
  ),
  network: (
    <svg {...ICON_PROPS}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5c2.3 2.4 3.4 5.2 3.4 8.5s-1.1 6.1-3.4 8.5c-2.3-2.4-3.4-5.2-3.4-8.5S9.7 5.9 12 3.5z" />
    </svg>
  ),
  layers: (
    <svg {...ICON_PROPS}>
      <path d="M12 3l9 5-9 5-9-5 9-5z" />
      <path d="M3 12.5l9 5 9-5M3 16.5l9 5 9-5" />
    </svg>
  ),
  coins: (
    <svg {...ICON_PROPS}>
      <circle cx="9" cy="9" r="5.5" />
      <path d="M14.5 6.2A5.5 5.5 0 1 1 9.8 14.8" />
      <path d="M9 7v4M7.5 9h3" />
    </svg>
  ),
  refresh: (
    <svg {...ICON_PROPS}>
      <path d="M20 11a8 8 0 0 0-14.5-4M4 4v3.5h3.5" />
      <path d="M4 13a8 8 0 0 0 14.5 4M20 20v-3.5h-3.5" />
    </svg>
  ),
};

function StateMark({ state }: { state: NodeState }) {
  return (
    <svg {...ICON_PROPS} className="stsTileMark" strokeWidth={2.2}>
      {state === "operational" ? <path d="M5 12.5l4.5 4.5L19 7.5" /> : null}
      {state === "degraded" ? <path d="M12 7v6M12 17v.01" /> : null}
      {state === "outage" ? <path d="M7 7l10 10M17 7L7 17" /> : null}
      {state === "unknown" || state === "loading" ? <path d="M8 12h8" /> : null}
    </svg>
  );
}

function TileGroup({
  service,
  phase,
}: {
  service: ServiceKey;
  phase: StatusPhase;
}) {
  const { t } = useTranslation();
  return (
    <div className="stsTileGroup" data-service={service}>
      <h3 className="stsTileGroupTitle">
        <span>{t(`status.services.${service}.name`)}</span>
        <small>{t(`status.services.${service}.role`)}</small>
      </h3>
      <ul className="stsTiles">
        {STATUS_TILES.filter((tile) => tile.service === service).map(
          (tile, index) => {
            const state = tileState(tile, phase);
            return (
              <li
                key={tile.id}
                className="stsTile"
                data-state={state}
                style={{ animationDelay: `${index * 50}ms` }}
              >
                <span className="stsTileIcon">{ICONS[tile.icon]}</span>
                <span className="stsTileText">
                  <strong>{t(`status.components.${tile.id}.name`)}</strong>
                  <small>{t(`status.components.${tile.id}.desc`)}</small>
                </span>
                <span className="stsTileState">
                  <StateMark state={state} />
                  <span>{t(`status.state.${state}`)}</span>
                </span>
              </li>
            );
          },
        )}
      </ul>
    </div>
  );
}

/** What each service is made of, lit up from the incidents it reported. */
export default function StatusComponents({ phase }: { phase: StatusPhase }) {
  return (
    <div className="stsTileGroups">
      <TileGroup service="wrhse" phase={phase} />
      <TileGroup service="ivana" phase={phase} />
    </div>
  );
}
