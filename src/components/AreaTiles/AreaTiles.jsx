import React from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import "./AreaTiles.scss";
import { fetchAreas } from "../../api/marketplaceApi";
import { HOME_AREA_SPOTLIGHT_SLUGS } from "../../lib/homeAreaSpotlights";

// Homepage/nav entry point into the marketplace — one tile per Area
// (Fashion Merch, Accessories, ...), data-driven so a new area (seeded
// via wrhseapi's scripts/seed-areas.js) shows up here with no code
// change. Replaces the old hardcoded Categories.jsx tiles, which linked
// to specific category ids from the pre-multitenant single-tenant data.
const AreaTiles = () => {
  const { data: areas } = useQuery({
    queryKey: ["areas"],
    queryFn: fetchAreas,
    staleTime: 5 * 60 * 1000,
  });

  const tileAreas = areas?.filter(
    (area) => !HOME_AREA_SPOTLIGHT_SLUGS.has(area.slug),
  );

  if (!tileAreas?.length) return null;

  return (
    <div className="areaTiles">
      {tileAreas.map((area) => (
        <Link className="areaTile" to={`/area/${area.slug}`} key={area.id}>
          {/* Below the hero, so never in the first viewport — there is no
              reason to spend a first-paint request on these. */}
          {area.imageUrl && (
            <img src={area.imageUrl} alt="" loading="lazy" decoding="async" />
          )}
          <span className="areaTileLabel">{area.name}</span>
        </Link>
      ))}
    </div>
  );
};

export default AreaTiles;
