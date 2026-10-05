import { createTheme } from "@mui/material/styles";

// Shared by main.jsx and entry-server.jsx so prerendered pages match.
// MUI styles itself from JS, so the build steps that resize our stylesheets
// (px to rem, and 1px off every font size; see vite.config) never reach it.
// This keeps MUI in step: type 1px smaller than MUI's defaults (base 14px to
// 13px, body text 16px to 15px), and spacing in rem so it follows the
// desktop scale set on <html> in app.scss.
export const muiTheme = createTheme({
  typography: {
    fontFamily: "inherit",
    fontSize: 13,
    body1: { fontSize: "0.9375rem" },
  },
  spacing: (/** @type {number} */ factor) => `${0.5 * factor}rem`,
});
