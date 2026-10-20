import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import useDocumentMeta from "../../hooks/useDocumentMeta";
import ServiceIncidents from "./StatusIncidents";
import StatusFlow from "./StatusFlow";
import StatusComponents from "./StatusComponents";
import StatusHeroGraphic from "./StatusHeroGraphic";
import StatusInfo from "./StatusInfo";
import { bannerState, nodeStates, relativeTime } from "./statusModel";
import { useStatus } from "./useStatus";
import "./Status.scss";
import "./StatusExtras.scss";

// Public system status. The first render is a fixed skeleton on the server and
// in the browser; the request runs in an effect (useStatus), so hydration
// agrees. Nothing else in the app fetches this.
export default function Status() {
  const { t, i18n } = useTranslation();
  const { phase, refresh } = useStatus();

  useDocumentMeta({
    title: t("status.meta.title"),
    description: t("status.meta.description"),
    path: "/status",
    noindex: true,
  });

  const banner = bannerState(phase);
  const nodes = nodeStates(phase);
  const checkedAgo =
    phase.kind === "ready"
      ? relativeTime(phase.data.generatedAt, phase.fetchedAt, i18n.language)
      : "";

  return (
    <div className="statusPage">
      <section className="stsHero" data-state={banner}>
        <div className="stsHeroCopy">
          <p className="stsEyebrow">{t("status.eyebrow")}</p>
          <h1 className="stsTitle">{t("status.title")}</h1>
          <p className="stsLead">{t("status.lead")}</p>
          <div
            className="stsBanner"
            data-state={banner}
            role="status"
            aria-live="polite"
            aria-busy={banner === "loading"}
          >
            <span className="stsBannerDot" aria-hidden="true" />
            <div>
              <strong>{t(`status.banner.${banner}.title`)}</strong>
              {banner === "unknown" ? (
                <>
                  <p>{t("status.banner.unknown.note")}</p>
                  <button type="button" className="stsRetry" onClick={refresh}>
                    {t("status.retry")}
                  </button>
                </>
              ) : null}
              {banner === "ivanaUnknown" ? (
                <p>{t("status.banner.ivanaUnknown.note")}</p>
              ) : null}
            </div>
          </div>
        </div>
        <StatusHeroGraphic state={banner} />
      </section>

      <section className="stsSection">
        <h2 className="stsHeading">{t("status.flow.heading")}</h2>
        <StatusFlow wrhse={nodes.wrhse} ivana={nodes.ivana} />
      </section>

      <section className="stsSection">
        <h2 className="stsHeading">{t("status.components.heading")}</h2>
        <StatusComponents phase={phase} />
      </section>

      <section className="stsSection">
        <h2 className="stsHeading">{t("status.incidentsHeading")}</h2>
        <div className="stsServices">
          <ServiceIncidents service="wrhse" phase={phase} state={nodes.wrhse} />
          <ServiceIncidents service="ivana" phase={phase} state={nodes.ivana} />
        </div>
        {checkedAgo ? (
          <p className="stsUpdated">
            {t("status.updated", { time: checkedAgo })}
          </p>
        ) : null}
      </section>

      <section className="stsSection">
        <h2 className="stsHeading">{t("status.info.heading")}</h2>
        <StatusInfo />
      </section>
    </div>
  );
}
