import React from "react";
import { cloudinaryUrl } from "../../lib/cloudinaryImage";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import "./AreaTiles.scss";
import { fetchAreas } from "../../api/marketplaceApi";
import { HOME_AREA_SPOTLIGHT_SLUGS } from "../../lib/homeAreaSpotlights";

// One tile per marketplace area, driven by the API, so new areas appear
// without a code change.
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
          {/* Below the hero, so no need to load these on first paint. */}
          {area.imageUrl && (
            <img
              src={cloudinaryUrl(area.imageUrl, 800)}
              alt=""
              loading="lazy"
              decoding="async"
            />
          )}
          <span className="areaTileLabel">{area.name}</span>
        </Link>
      ))}
    </div>
  );
};

export default AreaTiles;
