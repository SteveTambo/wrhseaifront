import React from "react";
import { cloudinarySrcSet, cloudinaryUrl } from "../../lib/cloudinaryImage";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import "./AreaTiles.scss";
import { fetchAreas } from "../../api/marketplaceApi";
import { HOME_AREA_SPOTLIGHT_SLUGS } from "../../lib/homeAreaSpotlights";
import { prefetchRouteOnIntent } from "../../lib/routePrefetch";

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
      {tileAreas.map((area) => {
        const imageUrl =
          area.slug === "accessories"
            ? "/img/tile-accessories-necklace-red.webp"
            : area.slug === "fashion"
              ? "/img/tile-fashion-nike-jacket.webp"
              : area.slug === "merchandise"
                ? "/img/demo/merch-plasma-blade.svg"
                : area.imageUrl;

        const areaPath = `/area/${area.slug}`;
        return (
          <Link
            className="areaTile"
            to={areaPath}
            key={area.id}
            {...prefetchRouteOnIntent(areaPath)}
          >
            {/* Below the hero, so no need to load these on first paint. */}
            {imageUrl && (
              <img
                src={cloudinaryUrl(imageUrl, 800)}
                srcSet={cloudinarySrcSet(imageUrl, [400, 800])}
                sizes="(max-width: 549px) calc(100vw - 20px), (max-width: 809px) calc((100vw - 30px) / 2), 400px"
                alt=""
                loading="lazy"
                decoding="async"
              />
            )}
            <span className="areaTileLabel">{area.name}</span>
          </Link>
        );
      })}
    </div>
  );
};

export default AreaTiles;
