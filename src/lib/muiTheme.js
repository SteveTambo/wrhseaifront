import { createTheme } from "@mui/material/styles";

// Shared by main.jsx and entry-server.jsx so prerendered pages match.
// MUI styles itself from JS, so the build steps that resize our stylesheets
// (px to rem, 1px off every font size and the desktop --font-scale; see
// vite.config) never reach it. This keeps MUI in step: type 1px smaller than
// MUI's defaults (base 14px to 13px, body text 16px to 15px), every text size
// multiplied by --font-scale like our own font sizes, and spacing in rem so it
// follows the desktop scale set on <html> in app.scss.

/** @param {string} size */
const scaled = (size) => `calc(${size} * var(--font-scale, 1))`;

// MUI's base is 14px; ours is 13px, so its px sizes shrink by the same ratio.
/** @param {number} px */
const scaledRem = (px) =>
  scaled(`${Math.round((px / 16) * (13 / 14) * 1e4) / 1e4}rem`);

const theme = createTheme({
  typography: {
    fontFamily: "inherit",
    fontSize: 13,
    body1: { fontSize: "0.9375rem" },
  },
  spacing: (/** @type {number} */ factor) => `${0.5 * factor}rem`,
  // A font size written in an sx prop ("0.9rem", "13px") is scaled too.
  // Plain numbers are left alone: those are mostly icon sizes.
  unstable_sxConfig: {
    fontSize: {
      themeKey: "typography",
      transform: (/** @type {unknown} */ value) =>
        typeof value === "string" && /^\d*\.?\d+(rem|px)$/.test(value)
          ? scaled(value)
          : /** @type {string | number} */ (value),
    },
  },
  // Sizes MUI sets outside the typography variants.
  components: {
    MuiButton: {
      styleOverrides: {
        sizeSmall: { fontSize: scaledRem(13) },
        sizeLarge: { fontSize: scaledRem(15) },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: { fontSize: scaledRem(13) },
        sizeSmall: { fontSize: scaledRem(13) },
      },
    },
  },
});

const TEXT_STYLES = /** @type {const} */ ([
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "subtitle1",
  "subtitle2",
  "body1",
  "body2",
  "button",
  "caption",
  "overline",
]);

for (const name of TEXT_STYLES) {
  const style = theme.typography[name];
  if (typeof style?.fontSize === "string") {
    style.fontSize = scaled(style.fontSize);
  }
}

export const muiTheme = theme;
