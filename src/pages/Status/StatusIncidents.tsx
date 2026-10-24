import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import type { StatusIncident } from "../../api/statusApi";
import {
  relativeTime,
  sortIncidents,
  type NodeState,
  type StatusPhase,
} from "./statusModel";

type ServiceKey = "wrhse" | "ivana";

const MAX_MESSAGE_LENGTH = 300;

// The visitor sees our translation of the incident code when there is one,
// and the API's plain sentence for a code this build does not know. React
// renders both as text, never as markup. Codes are per service because
// WRHSE and IVANA reuse a few names with different meanings.
export function incidentMessage(
  translate: (key: string) => string,
  exists: (key: string) => boolean,
  service: ServiceKey,
  incident: StatusIncident,
): string {
  const key = `status.incidents.${service}.${incident.code}`;
  if (exists(key)) return translate(key);
  return incident.message.slice(0, MAX_MESSAGE_LENGTH);
}

function SeverityIcon({ severity }: { severity: StatusIncident["severity"] }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable={false}
    >
      {severity === "outage" ? (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M9 9l6 6M15 9l-6 6" />
        </>
      ) : (
        <>
          <path d="M12 4l9 16H3L12 4z" />
          <path d="M12 10v4M12 17v.01" />
        </>
      )}
    </svg>
  );
}

function IncidentRow({
  service,
  incident,
  now,
}: {
  service: ServiceKey;
  incident: StatusIncident;
  now: number;
}) {
  const { t, i18n } = useTranslation();
  const resolved = Boolean(incident.resolvedAt);
  const since = relativeTime(incident.since, now, i18n.language);
  return (
    <li
      className="stsIncident"
      data-severity={incident.severity}
      data-resolved={resolved ? "true" : "false"}
    >
      <span className="stsIncidentIcon">
        <SeverityIcon severity={incident.severity} />
      </span>
      <div className="stsIncidentBody">
        <p className="stsIncidentMessage">
          {incidentMessage(
            (key) => String(i18n.t(key as never)),
            (key) => i18n.exists(key),
            service,
            incident,
          )}
        </p>
        <p className="stsIncidentMeta">
          <span>{t(`status.severity.${incident.severity}`)}</span>
          {since ? <span>{t("status.since", { time: since })}</span> : null}
          <span>{t("status.count", { count: incident.count })}</span>
        </p>
      </div>
      {resolved ? (
        <span className="stsBadge">{t("status.recovered")}</span>
      ) : null}
    </li>
  );
}

function CalmGraphic() {
  return (
    <svg
      className="stsCalm"
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable={false}
    >
      <circle className="stsCalmHalo" cx="32" cy="32" r="26" />
      <circle cx="32" cy="32" r="26" />
      <path d="M21 33l8 8 14-16" />
    </svg>
  );
}

interface ServiceIncidentsProps {
  service: ServiceKey;
  phase: StatusPhase;
  state: NodeState;
}

export default function ServiceIncidents({
  service,
  phase,
  state,
}: ServiceIncidentsProps) {
  const { t } = useTranslation();
  const incidents =
    phase.kind === "ready" ? sortIncidents(phase.data[service].incidents) : [];
  const now = phase.kind === "ready" ? phase.fetchedAt : 0;

  let body;
  if (phase.kind === "loading") {
    body = (
      <div className="stsSkeleton" aria-hidden="true">
        <span />
        <span />
      </div>
    );
  } else if (phase.kind === "error" || state === "unknown") {
    body = (
      <p className="stsEmpty stsEmpty--unknown">
        {service === "wrhse"
          ? t("status.cannotCheckWrhse")
          : t("status.cannotCheckIvana")}
      </p>
    );
  } else if (incidents.length === 0) {
    body = (
      <div className="stsEmpty">
        <CalmGraphic />
        <p>{t("status.noProblems")}</p>
      </div>
    );
  } else {
    body = (
      <ul className="stsIncidentList">
        {incidents.map((incident) => (
          <IncidentRow
            key={`${incident.code}-${incident.since}`}
            service={service}
            incident={incident}
            now={now}
          />
        ))}
      </ul>
    );
  }

  return (
    <section
      className="stsService"
      data-state={state}
      aria-labelledby={`sts-${service}-title`}
    >
      <header className="stsServiceHead">
        <h3 id={`sts-${service}-title`}>
          {t(`status.services.${service}.name`)}
        </h3>
        <span>{t(`status.services.${service}.role`)}</span>
      </header>
      {body}
    </section>
  );
}
