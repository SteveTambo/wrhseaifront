import { useEffect, useState, type CSSProperties } from "react";
import { Alert, Button, Skeleton } from "@mui/material";
import AutoAwesomeOutlinedIcon from "@mui/icons-material/AutoAwesomeOutlined";
import InsightsOutlinedIcon from "@mui/icons-material/InsightsOutlined";
import StorefrontOutlinedIcon from "@mui/icons-material/StorefrontOutlined";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import Reveal from "../WhatIsWrhse/Reveal";
import { Phone } from "../WhatIsWrhse/DiscoveryGraphics";
import {
  fetchMarketplaceInsights,
  type MarketplaceInsights,
} from "../../api/marketplaceApi";
import "../WhatIsWrhse/WhatIsWrhse.scss";
import "./CustomerWorkspaceWhatsNew.scss";

type InsightArea = MarketplaceInsights["areas"][number];
type ShareStore = InsightArea["marketShare"][number];

const shareBandKeys = {
  LEADER: "customerWorkspace.marketShareLeader",
  STRONG: "customerWorkspace.marketShareStrong",
  PRESENT: "customerWorkspace.marketSharePresent",
  EMERGING: "customerWorkspace.marketShareEmerging",
} as const satisfies Record<ShareStore["band"], string>;

const shareBandWeights: Record<ShareStore["band"], number> = {
  LEADER: 4,
  STRONG: 3,
  PRESENT: 2,
  EMERGING: 1,
};

const shareBandColors: Record<ShareStore["band"], string> = {
  LEADER: "var(--color-accent)",
  STRONG: "var(--color-marketing-accent-soft)",
  PRESENT: "var(--color-notification)",
  EMERGING: "var(--color-wishlist-heart-soft)",
};

function shareDonutStyle(stores: ShareStore[]): CSSProperties {
  if (!stores.length) {
    return { background: "var(--color-surface-muted)" };
  }
  const totalWeight = stores.reduce(
    (total, store) => total + shareBandWeights[store.band],
    0,
  );
  let start = 0;
  const slices = stores.map((store) => {
    const end = start + (shareBandWeights[store.band] / totalWeight) * 100;
    const slice = `${shareBandColors[store.band]} ${start}% ${end}%`;
    start = end;
    return slice;
  });
  return { background: `conic-gradient(${slices.join(", ")})` };
}

function MarketplaceInsightsSkeleton() {
  const { t } = useTranslation();
  return (
    <div
      className="customerWhatsNewSkeleton"
      role="status"
      aria-label={t("customerWorkspace.marketplaceInsightsLoading")}
    >
      <div className="customerWhatsNewSkeletonCards">
        <Skeleton variant="rounded" height={208} />
        <Skeleton variant="rounded" height={208} />
        <Skeleton variant="rounded" height={208} />
      </div>
    </div>
  );
}

function MarketPulsePhone({ area }: { area?: InsightArea }) {
  const { t } = useTranslation();
  const leader = area?.marketShare[0];
  return (
    <Phone
      className="customerWhatsNewPhone"
      label={`${t("customerWorkspace.marketplaceInsightsPeriod")} ${area?.name ?? "WRHSE"}`}
    >
      <div className="wiwMockTop">
        <span className="wiwMockFlag" aria-hidden="true" />
        <span className="wiwMockWordmark">WRHSE</span>
        <span className="wiwMockBurger" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      </div>
      <div className="wiwMockHero customerWhatsNewPhoneHero">
        <span className="customerWhatsNewPhoneBadge">
          {area?.name ?? t("customerWorkspace.whatsNewTab")}
        </span>
        <div className="customerWhatsNewPhoneOrb" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <div className="customerWhatsNewPhoneCaption">
          <small>{t("customerWorkspace.marketShareTitle")}</small>
          <strong>{t("customerWorkspace.marketShareLeader")}</strong>
        </div>
      </div>
      <div className="wiwMockBody">
        <strong>{leader?.name ?? t("customerWorkspace.whatsNewTab")}</strong>
        <em>
          {leader
            ? t(shareBandKeys[leader.band])
            : t("customerWorkspace.marketplaceInsightsPeriod")}
        </em>
        <div className="customerWhatsNewPhoneSignal" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
      </div>
    </Phone>
  );
}

function AreaLeaderCard({ area, delay }: { area: InsightArea; delay: number }) {
  const { t } = useTranslation();
  return (
    <Reveal className="wiwCard customerWhatsNewLeaderReveal" delay={delay}>
      <article className="customerWhatsNewLeaderCard">
        <header className="customerWhatsNewAreaHeading">
          <span aria-hidden="true">
            <StorefrontOutlinedIcon />
          </span>
          <div>
            <small>{t("customerWorkspace.marketplaceInsightsPeriod")}</small>
            <h3>{area.name}</h3>
          </div>
        </header>
        {area.leaderboard[0] && (
          <div className="customerWhatsNewLeaderSpotlight">
            <span>{t("customerWorkspace.marketShareLeader")}</span>
            <strong>{area.leaderboard[0]}</strong>
            <i aria-hidden="true" />
          </div>
        )}
        {area.leaderboard.length > 1 && (
          <div className="customerWhatsNewStoreCloud">
            {area.leaderboard.slice(1).map((store) => (
              <span key={store}>{store}</span>
            ))}
          </div>
        )}
      </article>
    </Reveal>
  );
}

function MarketShareAreaCard({
  area,
  delay,
}: {
  area: InsightArea;
  delay: number;
}) {
  const { t } = useTranslation();
  return (
    <Reveal className="customerWhatsNewShareReveal" delay={delay}>
      <article className="customerWhatsNewShareArea">
        <header>
          <span>{t("customerWorkspace.marketplaceInsightsPeriod")}</span>
          <h3>{area.name}</h3>
        </header>
        <div className="customerWhatsNewShareVisual">
          <div
            className="customerWhatsNewDonut"
            style={shareDonutStyle(area.marketShare)}
            aria-hidden="true"
          >
            <div>
              <span>{t("customerWorkspace.marketShareTitle")}</span>
              <strong>{t("customerWorkspace.whatsNewTab")}</strong>
            </div>
          </div>
          <ul className="customerWhatsNewShareLegend">
            {area.marketShare.map((store) => (
              <li key={store.name}>
                <span
                  className={`customerWhatsNewLegendDot customerWhatsNewLegendDot--${store.band.toLowerCase()}`}
                  aria-hidden="true"
                />
                <span>{store.name}</span>
                <small>{t(shareBandKeys[store.band])}</small>
              </li>
            ))}
          </ul>
        </div>
      </article>
    </Reveal>
  );
}

function MarketplaceInsightsPanels({
  areas,
}: {
  areas: MarketplaceInsights["areas"];
}) {
  const { t } = useTranslation();

  return (
    <>
      <section
        className="wiwSection customerWhatsNewLeadersSection"
        aria-labelledby="customer-area-leaders-title"
      >
        <div className="wiwSectionHead wiwSectionHead--left">
          <Reveal className="wiwKicker" delay={0}>
            {t("customerWorkspace.whatsNewTab")}
          </Reveal>
          <Reveal className="customerWhatsNewSectionTitle" delay={80}>
            <h2
              id="customer-area-leaders-title"
              className="wiwTitle wiwTitle--sub"
            >
              {t("customerWorkspace.areaLeaderboardTitle")}
            </h2>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>{t("customerWorkspace.areaLeaderboardIntro")}</p>
          </Reveal>
        </div>
        <div className="wiwFeatureGrid customerWhatsNewLeaderGrid">
          {areas.map((area, index) => (
            <AreaLeaderCard key={area.name} area={area} delay={index * 90} />
          ))}
        </div>
      </section>

      <section className="wiwSection customerWhatsNewShareSection">
        <div className="wiwSectionHead customerWhatsNewShareHead">
          <Reveal className="wiwKicker wiwKicker--assistant" delay={0}>
            <InsightsOutlinedIcon aria-hidden="true" />
            {t("customerWorkspace.whatsNewTab")}
          </Reveal>
          <Reveal as="h2" className="wiwTitle wiwTitle--sub" delay={80}>
            {t("customerWorkspace.marketShareTitle")}
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>{t("customerWorkspace.marketShareIntro")}</p>
          </Reveal>
        </div>
        <div className="customerWhatsNewShareGrid">
          {areas.map((area, index) => (
            <MarketShareAreaCard
              key={area.name}
              area={area}
              delay={index * 100}
            />
          ))}
        </div>
      </section>
    </>
  );
}

export default function CustomerWorkspaceWhatsNew() {
  const { t } = useTranslation();
  const [areas, setAreas] = useState<MarketplaceInsights["areas"]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError(false);
    fetchMarketplaceInsights({ signal: controller.signal })
      .then((response) => {
        if (active) setAreas(response.areas);
      })
      .catch(() => {
        if (active && !controller.signal.aborted) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [reload]);

  return (
    <main
      className="whatIsWrhse customerWhatsNew"
      aria-labelledby="customer-whats-new-title"
    >
      <section className="wiwHero customerWhatsNewHero">
        <div className="customerWhatsNewHeroCopy">
          <Reveal className="wiwEyebrow customerWhatsNewEyebrow" delay={0}>
            <AutoAwesomeOutlinedIcon aria-hidden="true" />
            <span>{t("customerWorkspace.whatsNewTab")}</span>
          </Reveal>
          <h1
            id="customer-whats-new-title"
            className="wiwHeroTitle customerWhatsNewTitle"
          >
            <Reveal as="span" className="wiwLine wiwLine--accent" delay={80}>
              {t("customerWorkspace.whatsNewTitle")}
            </Reveal>
          </h1>
          <Reveal className="wiwHeroLead customerWhatsNewHeroLead" delay={300}>
            <p>{t("customerWorkspace.whatsNewIntro")}</p>
          </Reveal>
          <Reveal className="customerWhatsNewSignal" delay={420}>
            <span aria-hidden="true">
              <InsightsOutlinedIcon />
            </span>
            {t("customerWorkspace.marketplaceInsightsPeriod")}
          </Reveal>
        </div>
        <Reveal className="wiwHeroStage customerWhatsNewHeroStage" delay={200}>
          <MarketPulsePhone area={areas[0]} />
        </Reveal>
        <span className="customerWhatsNewScrollHint" aria-hidden="true">
          <span />
        </span>
      </section>

      {loading && <MarketplaceInsightsSkeleton />}

      {error && (
        <Alert
          severity="error"
          role="alert"
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() => setReload((value) => value + 1)}
            >
              {t("customerWorkspace.retry")}
            </Button>
          }
        >
          {t("customerWorkspace.marketplaceInsightsLoadError")}
        </Alert>
      )}

      {!loading && !error && areas.length === 0 && (
        <section className="customerWhatsNewEmpty">
          <span aria-hidden="true">
            <StorefrontOutlinedIcon />
          </span>
          <h2>{t("customerWorkspace.marketplaceInsightsEmptyTitle")}</h2>
          <p>{t("customerWorkspace.marketplaceInsightsEmpty")}</p>
        </section>
      )}

      {!loading && !error && areas.length > 0 && (
        <MarketplaceInsightsPanels areas={areas} />
      )}
    </main>
  );
}
