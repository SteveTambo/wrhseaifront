import "./Home.scss";
import AreaTiles from "../../components/AreaTiles/AreaTiles";
import Contact from "../../components/Contact/Contact";
import FeaturedProducts from "../../components/FeaturedProducts/FeaturedProducts";
import Slider from "../../components/Slider/Slider";
import { HOME_AREA_SPOTLIGHTS } from "../../lib/homeAreaSpotlights";
import { useTranslation } from "../../i18n";

const SPOTLIGHT_KEYS = {
  cinema: {
    title: "home.cinemaTitle",
    eyebrow: "home.cinemaEyebrow",
    description: "home.cinemaDescription",
    browseLabel: "home.cinemaBrowse",
  },
  "books-and-comics": {
    title: "home.booksAndComicsTitle",
    eyebrow: "home.booksAndComicsEyebrow",
    description: "home.booksAndComicsDescription",
    browseLabel: "home.booksAndComicsBrowse",
  },
  beauty: {
    title: "home.beautyTitle",
    eyebrow: "home.beautyEyebrow",
    description: "home.beautyDescription",
    browseLabel: "home.beautyBrowse",
  },
  food: {
    title: "home.foodTitle",
    eyebrow: "home.foodEyebrow",
    description: "home.foodDescription",
    browseLabel: "home.foodBrowse",
  },
} as const;

const Home = () => {
  const { t } = useTranslation();
  const merchDescription = t("home.merchDescription");
  return (
    <div className="home">
      {/* The page's one h1; the cover slider has no text of its own. */}
      <h1 className="srOnly">
        WRHSE: a global Web3 retail business platform built on Solana. Merchants
        sell ahead and buyers pay directly in stablecoins from their own wallet.
      </h1>
      <Slider />
      <FeaturedProducts
        title={t("home.featuredProducts")}
        description={merchDescription}
        query={{ type: "featured" }}
      />
      <AreaTiles />
      <FeaturedProducts
        title={t("home.trendingProducts")}
        description={merchDescription}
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
      {/* Filtered by eventStage rather than the Events area: only real tickets
          have a stage, while an area filter would include merch. "any" means
          every stage. */}
      <FeaturedProducts
        title={t("home.events")}
        description={t("home.eventsDescription")}
        query={{ eventStage: "any" }}
      />
      <Contact />
    </div>
  );
};

export default Home;
