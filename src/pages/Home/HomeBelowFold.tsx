import AreaTiles from "../../components/AreaTiles/AreaTiles";
import Contact from "../../components/Contact/Contact";
import FeaturedProducts from "../../components/FeaturedProducts/FeaturedProducts";
import { HOME_AREA_SPOTLIGHTS } from "../../lib/homeAreaSpotlights";
import { useTranslation } from "../../i18n";
import { SPOTLIGHT_KEYS } from "./homeSpotlightCopy";

export default function HomeBelowFold({
  description,
}: {
  description: string;
}) {
  const { t } = useTranslation();
  return (
    <>
      <AreaTiles />
      <FeaturedProducts
        title={t("home.trendingProducts")}
        description={description}
        query={{ type: "trending" }}
      />
      {HOME_AREA_SPOTLIGHTS.map((area) => {
        const copy = SPOTLIGHT_KEYS[area.slug as keyof typeof SPOTLIGHT_KEYS];
        return (
          <FeaturedProducts
            className={`featuredProducts--spotlight featuredProducts--${area.slug}`}
            eyebrow={t(copy.eyebrow)}
            title={t(copy.title)}
            description={t(copy.description)}
            query={{ areaSlug: area.slug }}
            browseHref={`/area/${area.slug}`}
            browseLabel={t(copy.browseLabel)}
            key={area.slug}
          />
        );
      })}
      {/* Only real tickets have an event stage; an Events area also includes merch. */}
      <FeaturedProducts
        title={t("home.events")}
        description={t("home.eventsDescription")}
        query={{ eventStage: "any" }}
      />
      <Contact />
    </>
  );
}
