import React from "react";
import AreaTiles from "../../components/AreaTiles/AreaTiles";
import Contact from "../../components/Contact/Contact";
import FeaturedProducts from "../../components/FeaturedProducts/FeaturedProducts";
import Slider from "../../components/Slider/Slider";
import "./Home.scss";

const MERCH_BLURB =
  "Available merchandise pieces in association with different design houses and brands we have partnered with. Currently running promotions for purchase using USDC (or $HBX tokens) from ongoing giveaways";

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
      {/*
        Driven by eventStage rather than by the Events area, even though
        /products can filter on areaSlug too. An area filter would sweep up
        every listing an events store happens to sell - merch, a poster -
        whereas a stage is only ever set on an actual ticket. "any" means
        any stage, so a row shows upcoming and early-bird tickets together.
      */}
      <FeaturedProducts
        title="Events"
        description="Upcoming drops, parties and pop-ups from the brands and artists on WRHSE. Grab early-bird and advance tickets with USDC (or $HBX)."
        query={{ eventStage: "any" }}
      />
      <Contact />
    </div>
  );
};

export default Home;
