import React from "react";
import "./Card.scss";
import PlaceholderArtwork from "./PlaceholderArtwork";
import { THEMED_PLACEHOLDERS } from "./placeholderThemes";

type PlaceholderTheme = keyof typeof THEMED_PLACEHOLDERS;
type CardPlaceholderProps = {
  index?: number;
  category?: string;
  theme?: PlaceholderTheme;
};

// Empty rows should feel like part of the marketplace, not pretend to be
// products. Specialty areas get themed artwork while other rows stay quiet.
const PLACEHOLDERS = ["COMING SOON", "NEW DROP", "IN THE WORKS", "STAY TUNED"];

const CardPlaceholder = ({
  index = 0,
  category = "",
  theme,
}: CardPlaceholderProps) => {
  const themeContent = theme ? THEMED_PLACEHOLDERS[theme] : undefined;
  const label = themeContent
    ? themeContent.collection
    : PLACEHOLDERS[index % PLACEHOLDERS.length];
  const collection = category.toLowerCase().includes("event")
    ? "EVENTS"
    : "MARKETPLACE";
  const cardTitle = themeContent
    ? themeContent.titles[index % themeContent.titles.length]
    : "More to discover soon";

  return (
    <div
      className={`card cardPlaceholder${themeContent ? ` cardPlaceholder--${theme}` : ""}`}
      aria-label={`${label} placeholder`}
    >
      <div className="cardPlaceholderImage">
        <span className="cardPlaceholderMark">WRHSE</span>
        {themeContent ? (
          <PlaceholderArtwork theme={theme ?? "beauty"} index={index} />
        ) : (
          <div className="cardPlaceholderCenter">
            <span>{label}</span>
            <small>{collection}</small>
          </div>
        )}
        <span className="cardPlaceholderNumber">0{index + 1}</span>
      </div>
      <span className="storeLabel">{themeContent?.label || "WRHSE"}</span>
      <h2>{cardTitle}</h2>
      <div className="cardPlaceholderMeta">
        <span>
          {themeContent
            ? themeContent.details[index % themeContent.details.length]
            : "Curated marketplace"}
        </span>
        <span>SOON</span>
      </div>
    </div>
  );
};

export default CardPlaceholder;
