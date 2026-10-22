import React from "react";
import { THEMED_PLACEHOLDERS, ART_LABELS } from "./placeholderThemes";
import { ProductIllustration } from "./ProductIllustration";

type PlaceholderTheme = keyof typeof THEMED_PLACEHOLDERS;

function PlaceholderArtwork({
  theme,
  index,
}: {
  theme: PlaceholderTheme;
  index: number;
}) {
  const item =
    THEMED_PLACEHOLDERS[theme].illustrations[
      index % THEMED_PLACEHOLDERS[theme].illustrations.length
    ];

  return (
    <svg
      className={`cardPlaceholderArt cardPlaceholderArt--${theme}`}
      viewBox="0 0 240 280"
      role="img"
      aria-label={ART_LABELS[theme](item)}
      data-illustration={item}
    >
      {theme === "cinema" && (
        <>
          {/* A projector beam from the top edge, and film-strip holes down
              both sides. */}
          <path className="cinemaBeam" d="M104 0h32l78 238H26z" />
          <g className="cinemaFilm">
            {Array.from({ length: 10 }, (_, row) => (
              <g key={row}>
                <rect x="7" y={22 + row * 25} width="8" height="13" rx="2" />
                <rect x="225" y={22 + row * 25} width="8" height="13" rx="2" />
              </g>
            ))}
          </g>
        </>
      )}
      <ellipse className="artShadow" cx="120" cy="234" rx="76" ry="13" />
      <circle className="artHalo" cx="120" cy="142" r="91" />
      <path className="artSparkle" d="M47 92v18m-9-9h18m124 54v14m-7-7h14" />
      <circle className="artBubble" cx="64" cy="183" r="5" />
      <circle className="artBubble" cx="178" cy="105" r="4" />

      <ProductIllustration theme={theme} item={item} />
    </svg>
  );
}

export default PlaceholderArtwork;
