// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React from "react";
import AreaTiles from "../../components/AreaTiles/AreaTiles";
import Contact from "../../components/Contact/Contact";
import FeaturedProducts from "../../components/FeaturedProducts/FeaturedProducts";
import Slider from "../../components/Slider/Slider";
import { HOME_AREA_SPOTLIGHTS } from "../../lib/homeAreaSpotlights";
import "./Home.scss";

// "in association with ... brands we have partnered with" described a
// curated roster WRHSE had signed, which is the opposite of what this is:
// any seller can open a pop-up store here, and nobody is partnered in.
const MERCH_BLURB =
  "Listings from the stores currently trading on WRHSE - fashion houses, brands, tailors, artists and independent businesses. Buy with USDC (or $HBX tokens) straight from your own wallet.";

const Home = () => {
  return (
    <div className="home">
      <Slider />
      <FeaturedProducts
        title="Featured products"
        description={MERCH_BLURB}
        query={{ type: "featured" }}
      />
      <AreaTiles />
      <FeaturedProducts
        title="Trending products"
        description={MERCH_BLURB}
        query={{ type: "trending" }}
      />
      {HOME_AREA_SPOTLIGHTS.map((area) => (
        <FeaturedProducts
          className={`featuredProducts--spotlight featuredProducts--${area.slug}`}
          eyebrow={area.eyebrow}
          title={area.name}
          description={area.description}
          query={{ areaSlug: area.slug }}
          browseHref={`/area/${area.slug}`}
          browseLabel={area.browseLabel}
          key={area.slug}
        />
      ))}
      {/*
        Driven by eventStage rather than by the Events area, even though
        /products can filter on areaSlug too. An area filter would sweep up
        every listing an events store happens to sell - merch, a poster -
        whereas a stage is only ever set on an actual ticket. "any" means
        any stage, so a row shows upcoming and early-bird tickets together.
      */}
      <FeaturedProducts
        title="Events"
        description="Shows, parties and listening sessions from the event companies, artists and promoters on WRHSE. Grab tickets at any stage with USDC (or $HBX)."
        query={{ eventStage: "any" }}
      />
      <Contact />
    </div>
  );
};

export default Home;
