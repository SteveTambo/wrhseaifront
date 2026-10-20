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
  components: {
    MuiMenu: {
      styleOverrides: {
        paper: {
          marginTop: "6px",
          padding: "6px",
          border: "1px solid var(--color-border-subtle)",
          borderRadius: "14px",
          backgroundColor: "var(--color-paper)",
          boxShadow: "0 12px 32px var(--color-nav-shadow-strong)",
          maxHeight: "min(360px, calc(100vh - 32px))",
        },
        list: { padding: "0 !important" },
      },
    },
    MuiMenuItem: {
      styleOverrides: {
        root: {
          minHeight: "40px",
          margin: "2px 0",
          padding: "9px 12px",
          borderRadius: "9px",
          color: "var(--color-ink-light)",
          transition: "background-color 140ms ease, color 140ms ease",
          "&:hover, &.Mui-focusVisible": {
            backgroundColor: "var(--color-nav-hover)",
            color: "var(--color-ink)",
          },
          "&.Mui-selected": {
            backgroundColor: "var(--color-surface-soft)",
            color: "var(--color-ink)",
            fontWeight: 700,
          },
          "&.Mui-selected:hover, &.Mui-selected.Mui-focusVisible": {
            backgroundColor: "var(--color-nav-hover)",
          },
        },
      },
    },
  },
  spacing: (/** @type {number} */ factor) => `${0.5 * factor}rem`,
});
