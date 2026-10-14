// @ts-nocheck
import React from "react";
import "./Card.scss";

// Empty rows should feel like part of the marketplace, not pretend to be
// products. Specialty areas get themed artwork while other rows stay quiet.
const PLACEHOLDERS = ["COMING SOON", "NEW DROP", "IN THE WORKS", "STAY TUNED"];

const THEMED_PLACEHOLDERS = {
  beauty: {
    label: "BEAUTY",
    collection: "BEAUTY & SELF-CARE",
    titles: [
      "Skincare finds coming soon",
      "A little self-care is on the way",
      "Independent beauty brands, soon",
      "Makeup finds coming soon",
    ],
    details: ["Skincare", "Self-care", "Indie beauty", "Makeup"],
    illustrations: ["serum", "cream", "dropper", "lipstick"],
  },
  food: {
    label: "FOOD",
    collection: "FOOD & QUICK BITES",
    titles: [
      "Food stalls are coming soon",
      "Fresh drinks on the way",
      "Quick bites, coming soon",
      "More local food to discover",
    ],
    details: ["Fresh picks", "Drinks", "Street food", "Made nearby"],
    illustrations: ["burger", "drink", "fries", "wrap"],
  },
  cinema: {
    label: "CINEMA",
    collection: "MOVIES & SCREENINGS",
    titles: [
      "Tonight's screenings, soon",
      "Movie nights are on the way",
      "Grab your tickets, soon",
      "More to watch, coming soon",
    ],
    details: ["Now showing", "Late show", "Matinee", "Premieres"],
    illustrations: ["ticket", "popcorn", "clapper", "reel"],
  },
};

const ART_LABELS = {
  beauty: (item) => `Illustration of a ${item} beauty product`,
  food: (item) => `Illustration of ${item} from a food stall`,
  cinema: (item) => `Illustration of a cinema ${item}`,
};

function PlaceholderArtwork({ theme, index }) {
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

      {theme === "beauty" && item === "serum" && (
        <g className="beautyProduct">
          <rect
            className="beautyCap"
            x="105"
            y="53"
            width="30"
            height="16"
            rx="4"
          />
          <rect
            className="beautyNeck"
            x="110"
            y="67"
            width="20"
            height="23"
            rx="5"
          />
          <path
            className="beautyBottle"
            d="M99 84h42a10 10 0 0 1 10 10v112a16 16 0 0 1-16 16h-30a16 16 0 0 1-16-16V94a10 10 0 0 1 10-10Z"
          />
          <rect
            className="beautyLabel"
            x="100"
            y="126"
            width="40"
            height="50"
            rx="8"
          />
          <text className="artLabel" x="120" y="148">
            GLOW
          </text>
          <text className="artSubLabel" x="120" y="162">
            SERUM
          </text>
        </g>
      )}

      {theme === "beauty" && item === "cream" && (
        <g className="beautyProduct">
          <path
            className="beautyJar"
            d="M73 113h94v82a15 15 0 0 1-15 15H88a15 15 0 0 1-15-15v-82Z"
          />
          <rect
            className="beautyCap"
            x="68"
            y="94"
            width="104"
            height="24"
            rx="8"
          />
          <rect
            className="beautyLabel"
            x="94"
            y="142"
            width="52"
            height="38"
            rx="8"
          />
          <text className="artLabel" x="120" y="158">
            SOFT
          </text>
          <text className="artSubLabel" x="120" y="171">
            CREAM
          </text>
        </g>
      )}

      {theme === "beauty" && item === "dropper" && (
        <g className="beautyProduct">
          <rect
            className="beautyCap"
            x="108"
            y="56"
            width="24"
            height="37"
            rx="8"
          />
          <path className="beautyDropper" d="m114 56 4-22h4l4 22" />
          <rect
            className="beautyNeck"
            x="104"
            y="87"
            width="32"
            height="18"
            rx="5"
          />
          <path
            className="beautyBottle"
            d="M96 101h48a10 10 0 0 1 10 10v91a18 18 0 0 1-18 18h-32a18 18 0 0 1-18-18v-91a10 10 0 0 1 10-10Z"
          />
          <rect
            className="beautyLabel"
            x="101"
            y="137"
            width="38"
            height="44"
            rx="8"
          />
          <text className="artLabel" x="120" y="155">
            DEW
          </text>
          <text className="artSubLabel" x="120" y="168">
            OIL
          </text>
        </g>
      )}

      {theme === "beauty" && item === "lipstick" && (
        <g className="beautyProduct">
          <path
            className="lipstickColor"
            d="M98 119h44v84a12 12 0 0 1-12 12h-20a12 12 0 0 1-12-12v-84Z"
          />
          <path className="lipstickCase" d="M103 100h34v36h-34z" />
          <path
            className="lipstickBullet"
            d="M106 100V78a14 14 0 0 1 28 0v22h-28Z"
          />
          <rect
            className="beautyLabel"
            x="104"
            y="166"
            width="32"
            height="17"
            rx="5"
          />
          <text className="artSubLabel" x="120" y="178">
            COLOR
          </text>
        </g>
      )}

      {theme === "food" && item === "burger" && (
        <g className="foodProduct">
          <path
            className="foodBread"
            d="M56 137c0-36 29-61 64-61s64 25 64 61H56Z"
          />
          <ellipse className="foodSeed" cx="93" cy="99" rx="3" ry="5" />
          <ellipse className="foodSeed" cx="121" cy="88" rx="3" ry="5" />
          <ellipse className="foodSeed" cx="147" cy="101" rx="3" ry="5" />
          <path
            className="foodLettuce"
            d="M58 139q10-13 20 0t20 0 20 0 20 0 20 0 20 0 20 0v16H58z"
          />
          <rect
            className="foodPatty"
            x="61"
            y="154"
            width="118"
            height="23"
            rx="10"
          />
          <path
            className="foodFilling"
            d="M63 178q13-11 26 0t26 0 26 0 26 0 13 0v11H63z"
          />
          <path
            className="foodBread"
            d="M61 188h118v13a14 14 0 0 1-14 14H75a14 14 0 0 1-14-14v-13Z"
          />
        </g>
      )}

      {theme === "food" && item === "drink" && (
        <g className="foodProduct">
          <path className="drinkStraw" d="m130 73 18-30" />
          <path
            className="drinkCup"
            d="M75 91h91l-11 117a14 14 0 0 1-14 13h-41a14 14 0 0 1-14-13L75 91Z"
          />
          <path
            className="drinkLid"
            d="M69 85a8 8 0 0 1 8-8h87a8 8 0 0 1 8 8v12H69V85Z"
          />
          <circle className="drinkBadge" cx="120" cy="147" r="25" />
          <path
            className="drinkLeaf"
            d="M109 150q11-23 24-11-4 17-24 11Zm9 8 8-12"
          />
        </g>
      )}

      {theme === "food" && item === "fries" && (
        <g className="foodProduct">
          <path className="fry" d="m83 84 16-5 23 91-16 5z" />
          <path className="fry" d="m108 73 17-1 7 95-17 1z" />
          <path className="fry" d="m135 79 17 5-19 88-17-4z" />
          <path className="fry" d="m158 94 16 8-34 78-15-7z" />
          <path
            className="friesBox"
            d="M70 157h101l-12 54a13 13 0 0 1-13 10H95a13 13 0 0 1-13-10l-12-54Z"
          />
          <path className="friesStripe" d="M115 164h12v54h-12z" />
        </g>
      )}

      {theme === "cinema" && item === "ticket" && (
        <g className="cinemaProduct" transform="rotate(-9 120 144)">
          <path
            className="cinemaTicket"
            d="M52 100h136a8 8 0 0 1 8 8v22a14 14 0 0 0 0 28v22a8 8 0 0 1-8 8H52a8 8 0 0 1-8-8v-22a14 14 0 0 0 0-28v-22a8 8 0 0 1 8-8Z"
          />
          <path className="cinemaPerf" d="M154 108v72" />
          <text className="artLabel" x="99" y="140">
            ADMIT
          </text>
          <text className="artLabel" x="99" y="158">
            ONE
          </text>
          <path
            className="cinemaStar"
            d="m175 131 4.5 9.5 10.5 1.4-7.7 7.2 2 10.4-9.3-5.1-9.3 5.1 2-10.4-7.7-7.2 10.5-1.4z"
          />
        </g>
      )}

      {theme === "cinema" && item === "popcorn" && (
        <g className="cinemaProduct">
          <circle className="popKernel" cx="92" cy="104" r="17" />
          <circle className="popKernel" cx="148" cy="104" r="17" />
          <circle className="popKernel" cx="120" cy="90" r="20" />
          <circle className="popKernel" cx="104" cy="78" r="14" />
          <circle className="popKernel" cx="137" cy="76" r="14" />
          <circle className="popKernel" cx="76" cy="122" r="13" />
          <circle className="popKernel" cx="164" cy="122" r="13" />
          <path
            className="popBucket"
            d="M72 118h96l-12 100a10 10 0 0 1-10 9H94a10 10 0 0 1-10-9L72 118Z"
          />
          <path
            className="popStripe"
            d="M72 118H88L96 227H84ZM104 118H120L120 227H108ZM136 118H152L144 227H132Z"
          />
          <path
            className="popOutline"
            d="M72 118h96l-12 100a10 10 0 0 1-10 9H94a10 10 0 0 1-10-9L72 118Z"
          />
          <rect
            className="cinemaPlate"
            x="93"
            y="158"
            width="54"
            height="28"
            rx="6"
          />
          <text className="artLabel" x="120" y="176">
            POPCORN
          </text>
        </g>
      )}

      {theme === "cinema" && item === "clapper" && (
        <g className="cinemaProduct">
          <rect
            className="clapBody"
            x="60"
            y="132"
            width="120"
            height="86"
            rx="8"
          />
          <g transform="rotate(-13 62 132)">
            <rect
              className="clapBar"
              x="60"
              y="106"
              width="120"
              height="24"
              rx="5"
            />
            <path
              className="clapStripe"
              d="M78 106 66 130h18l12-24ZM108 106l-12 24h18l12-24ZM138 106l-12 24h18l12-24Z"
            />
          </g>
          <rect
            className="clapBar"
            x="60"
            y="132"
            width="120"
            height="16"
            rx="3"
          />
          <path
            className="clapStripe"
            d="M60 132h16l-10 16H60ZM90 132h16l-10 16H80ZM120 132h16l-10 16h-16ZM150 132h16l-10 16h-16Z"
          />
          <text className="artLabel" x="120" y="186">
            SCENE 1
          </text>
          <text className="artSubLabel" x="120" y="202">
            TAKE 1 · ACTION
          </text>
        </g>
      )}

      {theme === "cinema" && item === "reel" && (
        <g className="cinemaProduct">
          <path className="reelStrip" d="m156 188 38 36-17 10-42-34z" />
          <circle className="reelStripHole" cx="172" cy="212" r="2.4" />
          <circle className="reelStripHole" cx="183" cy="222" r="2.4" />
          <circle className="reelDisc" cx="120" cy="140" r="64" />
          <circle className="reelRing" cx="120" cy="140" r="52" />
          <circle className="reelHole" cx="154" cy="140" r="13" />
          <circle className="reelHole" cx="137" cy="169.4" r="13" />
          <circle className="reelHole" cx="103" cy="169.4" r="13" />
          <circle className="reelHole" cx="86" cy="140" r="13" />
          <circle className="reelHole" cx="103" cy="110.6" r="13" />
          <circle className="reelHole" cx="137" cy="110.6" r="13" />
          <circle className="reelHub" cx="120" cy="140" r="14" />
        </g>
      )}

      {theme === "food" && item === "wrap" && (
        <g className="foodProduct">
          <path
            className="wrapPaper"
            d="M61 106 174 83l23 105-111 34L61 106Z"
          />
          <path className="wrapFilling" d="m68 109 99-20 14 61-94 27-19-68Z" />
          <path
            className="foodLettuce"
            d="m78 119 12-12 11 8 12-13 12 7 11-13 13 8 10-12 8 7 5 20-91 23z"
          />
          <circle className="wrapTomato" cx="105" cy="137" r="9" />
          <circle className="wrapTomato" cx="139" cy="126" r="8" />
          <path className="wrapFold" d="m89 177 96-28 12 39-111 34-8-45Z" />
        </g>
      )}
    </svg>
  );
}

const CardPlaceholder = ({ index = 0, category = "", theme }) => {
  const themeContent = THEMED_PLACEHOLDERS[theme];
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
          <PlaceholderArtwork theme={theme} index={index} />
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
