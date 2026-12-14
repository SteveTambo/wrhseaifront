import { useEffect, useState } from "react";
import { Alert, Button, Skeleton } from "@mui/material";
import AutoAwesomeOutlinedIcon from "@mui/icons-material/AutoAwesomeOutlined";
import InsightsOutlinedIcon from "@mui/icons-material/InsightsOutlined";
import StorefrontOutlinedIcon from "@mui/icons-material/StorefrontOutlined";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import {
  fetchMarketplaceInsights,
  type MarketplaceInsights,
} from "../../api/marketplaceApi";
import "./CustomerWorkspaceWhatsNew.scss";

const shareBandKeys = {
  LEADER: "customerWorkspace.marketShareLeader",
  STRONG: "customerWorkspace.marketShareStrong",
  PRESENT: "customerWorkspace.marketSharePresent",
  EMERGING: "customerWorkspace.marketShareEmerging",
} as const;

function MarketplaceInsightsSkeleton() {
  return (
    <div
      className="customerWhatsNewSkeleton"
      role="status"
      aria-label="customerWorkspace.marketplaceInsightsLoading"
    >
      <div>
        <Skeleton variant="rounded" height={28} />
        <Skeleton variant="rounded" height={72} />
        <Skeleton variant="rounded" height={72} />
      </div>
      <div>
        <Skeleton variant="rounded" height={28} />
        <Skeleton variant="rounded" height={72} />
        <Skeleton variant="rounded" height={72} />
      </div>
    </div>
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
      className="customerWhatsNew"
      aria-labelledby="customer-whats-new-title"
    >
      <header className="customerWhatsNewHeader">
        <div>
          <span className="customerWhatsNewKicker">
            <AutoAwesomeOutlinedIcon aria-hidden="true" />
            {t("customerWorkspace.whatsNewTab")}
          </span>
          <h1 id="customer-whats-new-title">
            {t("customerWorkspace.whatsNewTitle")}
          </h1>
          <p>{t("customerWorkspace.whatsNewIntro")}</p>
        </div>
        <span className="customerWhatsNewHeaderMark" aria-hidden="true">
          <InsightsOutlinedIcon />
        </span>
      </header>

      <div className="customerWhatsNewPeriod">
        {t("customerWorkspace.marketplaceInsightsPeriod")}
      </div>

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
        <div className="customerWhatsNewPanels">
          <section
            className="customerWhatsNewPanel"
            aria-labelledby="customer-area-leaders-title"
          >
            <header className="customerWhatsNewPanelHeader">
              <span className="customerWhatsNewPanelIcon" aria-hidden="true">
                <StorefrontOutlinedIcon />
              </span>
              <div>
                <h2 id="customer-area-leaders-title">
                  {t("customerWorkspace.areaLeaderboardTitle")}
                </h2>
                <p>{t("customerWorkspace.areaLeaderboardIntro")}</p>
              </div>
            </header>
            <div className="customerWhatsNewAreaGrid">
              {areas.map((area) => (
                <article className="customerWhatsNewArea" key={area.name}>
                  <h3>{area.name}</h3>
                  <ul>
                    {area.leaderboard.map((storeName) => (
                      <li key={storeName}>{storeName}</li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </section>

          <section
            className="customerWhatsNewPanel"
            aria-labelledby="customer-market-share-title"
          >
            <header className="customerWhatsNewPanelHeader">
              <span className="customerWhatsNewPanelIcon" aria-hidden="true">
                <InsightsOutlinedIcon />
              </span>
              <div>
                <h2 id="customer-market-share-title">
                  {t("customerWorkspace.marketShareTitle")}
                </h2>
                <p>{t("customerWorkspace.marketShareIntro")}</p>
              </div>
            </header>
            <div className="customerWhatsNewAreaGrid">
              {areas.map((area) => (
                <article className="customerWhatsNewArea" key={area.name}>
                  <h3>{area.name}</h3>
                  <div className="customerWhatsNewShareList">
                    {area.marketShare.map((store) => (
                      <div
                        className="customerWhatsNewShareRow"
                        key={store.name}
                      >
                        <div className="customerWhatsNewShareLabel">
                          <span>{store.name}</span>
                          <span>{t(shareBandKeys[store.band])}</span>
                        </div>
                        <span
                          className="customerWhatsNewShareTrack"
                          aria-hidden="true"
                        >
                          <span
                            className={`customerWhatsNewShareFill customerWhatsNewShareFill--${store.band.toLowerCase()}`}
                          />
                        </span>
                      </div>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
