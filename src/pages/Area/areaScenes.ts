import { AREA_SCENE_ASSETS } from "./areaSceneAssets.js";

// Per-area look for the Area hero. Each scene is a few CSS variables set
// inline on the hero: the --color-shelf-* tokens it overrides, a wall
// backdrop (a tiny SVG in public/img/area, fetched only on that area's page)
// and an optional texture drawn over the ledge. Nothing here adds to the
// stylesheet, and an area with no entry keeps the default shelf.

/**
 * @param name SVG file name in public/img/area
 * @param colors the nine --color-shelf-* values, in the order below
 * @param ledge a ledge texture and its background-size
 */
const scene = (
  name: keyof typeof AREA_SCENE_ASSETS,
  colors: string[],
  ledge?: [string, string],
): Record<string, string> => ({
  "--area-scene": `url(${AREA_SCENE_ASSETS[name]})`,
  // Each panorama fills the strip once, preventing clipped graffiti from
  // restarting mid-mural as a repeated tile.
  "--area-scene-size": "100% 100%",
  "--color-shelf-wall": colors[0],
  "--color-shelf-wall-deep": colors[1],
  "--color-shelf-wall-wash": colors[2],
  "--color-shelf-top-back": colors[3],
  "--color-shelf-top-front": colors[4],
  "--color-shelf-face": colors[5],
  "--color-shelf-face-deep": colors[6],
  "--color-shelf-led-soft": colors[7],
  "--color-shelf-spot": colors[8],
  ...(ledge && { "--area-ledge": ledge[0], "--area-ledge-size": ledge[1] }),
});

export const AREA_SCENES = {
  // Red velvet curtains and a film strip; the ledge is a stage lip with
  // footlights.
  cinema: scene(
    "cinema",
    [
      "#12040a",
      "#1c050c",
      "rgb(255 90 90 / 14%)",
      "#2a0a12",
      "#4a1220",
      "#2b0a12",
      "#12040a",
      "rgb(255 190 90 / 12%)",
      "rgb(255 210 160 / 30%)",
    ],
    [
      "radial-gradient(circle at 50% 9px, #ffe2a0 0 3px, rgb(255 200 100 / 35%) 4px, transparent 9px)",
      "44px 100%",
    ],
  ),
  // Mirror-bulb vanity wall over a rose-marble counter.
  beauty: scene(
    "beauty",
    [
      "#240c1b",
      "#33102a",
      "rgb(255 170 200 / 16%)",
      "#4a2236",
      "#6f3a52",
      "#4d2338",
      "#2a0f1f",
      "rgb(255 150 190 / 12%)",
      "rgb(255 220 235 / 30%)",
    ],
    [
      "linear-gradient(115deg, transparent 30%, rgb(255 255 255 / 14%) 31% 32%, transparent 33% 70%, rgb(255 255 255 / 10%) 71% 72%, transparent 73%)",
      "170px 100%",
    ],
  ),
  // Boutique: a clothes rail on a charcoal wall, polished dark counter.
  fashion: scene("fashion", [
    "#121318",
    "#1b1c24",
    "rgb(200 210 255 / 10%)",
    "#2a2c36",
    "#454856",
    "#2d2f3a",
    "#14151b",
    "rgb(200 200 255 / 8%)",
    "rgb(235 238 255 / 26%)",
  ]),
  // Pegboard with hooks and merch, plywood shelf.
  merchandise: scene(
    "merchandise",
    [
      "#0f1f22",
      "#16292d",
      "rgb(120 230 220 / 12%)",
      "#6b4a2a",
      "#8f6a3f",
      "#583c22",
      "#2b1c0e",
      "rgb(120 230 220 / 8%)",
      "rgb(255 235 200 / 28%)",
    ],
    [
      "repeating-linear-gradient(90deg, transparent 0 38px, rgb(0 0 0 / 14%) 38px 40px)",
      "100% 100%",
    ],
  ),
  // Jewellery case: velvet navy, hanging chains and gems, gold-trimmed glass.
  accessories: scene(
    "accessories",
    [
      "#080d1e",
      "#0e1630",
      "rgb(150 190 255 / 14%)",
      "#16213f",
      "#26365e",
      "#18244a",
      "#080d1e",
      "rgb(216 183 101 / 12%)",
      "rgb(255 240 200 / 30%)",
    ],
    [
      "linear-gradient(90deg, transparent, rgb(216 183 101 / 35%), transparent)",
      "100% 3px",
    ],
  ),
  // Market stall: striped awning over tiled wall, butcher-block counter.
  food: scene(
    "food",
    [
      "#1d0f08",
      "#2a160c",
      "rgb(255 190 110 / 14%)",
      "#6a4424",
      "#8c5d32",
      "#5e3b1e",
      "#2e1a0c",
      "rgb(255 160 80 / 11%)",
      "rgb(255 225 175 / 30%)",
    ],
    [
      "repeating-linear-gradient(90deg, transparent 0 56px, rgb(0 0 0 / 16%) 56px 58px)",
      "100% 100%",
    ],
  ),
  // Sneaker wall: charcoal brick-stripe wall with a tagged high-top, matte
  // dark counter.
  sneakers: scene(
    "sneakers",
    [
      "#101218",
      "#171a22",
      "rgb(255 120 80 / 12%)",
      "#272a35",
      "#3f4352",
      "#2a2d39",
      "#12141a",
      "rgb(255 160 70 / 10%)",
      "rgb(255 240 220 / 28%)",
    ],
    [
      "repeating-linear-gradient(90deg, transparent 0 46px, rgb(0 0 0 / 16%) 46px 48px)",
      "100% 100%",
    ],
  ),
  // Concert stage: truss, spotlights and beams, LED-lit stage edge.
  events: scene(
    "events",
    [
      "#0b0710",
      "#150a1a",
      "rgb(255 120 90 / 14%)",
      "#241329",
      "#3d1f3f",
      "#291330",
      "#0b0710",
      "rgb(255 60 90 / 14%)",
      "rgb(255 220 190 / 30%)",
    ],
    [
      "linear-gradient(90deg, #ff3d6e, #ffb13d, #3dd6ff, #a13dff, #ff3d6e)",
      "100% 3px",
    ],
  ),
};
