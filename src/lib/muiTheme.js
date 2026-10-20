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
    MuiAlert: {
      styleOverrides: {
        root: {
          position: "relative",
          alignItems: "center",
          overflow: "hidden",
          border: "1px solid var(--color-border-subtle)",
          borderRadius: "14px",
          padding: "10px 14px",
          boxShadow: "0 4px 14px rgb(17 17 17 / 5%)",
          fontSize: "0.875rem",
          lineHeight: 1.45,
        },
        icon: {
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          width: "30px",
          height: "30px",
          marginRight: "12px",
          padding: 0,
          borderRadius: "10px",
          backgroundColor: "var(--color-surface-soft)",
        },
        message: {
          padding: "2px 0",
          fontWeight: 600,
        },
        standardSuccess: {
          color: "var(--color-success)",
          borderColor: "rgb(46 125 50 / 22%)",
          background:
            "linear-gradient(112deg, var(--color-paper) 0%, #f6faf6 100%)",
          boxShadow:
            "inset 3px 0 var(--color-primary), 0 4px 14px rgb(17 17 17 / 5%)",
          "& .MuiAlert-icon": {
            color: "var(--color-primary)",
            backgroundColor: "var(--color-profile-tone-07)",
          },
        },
        standardError: {
          color: "var(--color-error)",
          borderColor: "rgb(179 38 30 / 22%)",
          background: "linear-gradient(112deg, var(--color-paper), #fff8f7)",
          boxShadow:
            "inset 3px 0 var(--color-error), 0 4px 14px rgb(17 17 17 / 5%)",
          "& .MuiAlert-icon": {
            color: "var(--color-error)",
            backgroundColor: "var(--color-status-bad-soft)",
          },
        },
        standardWarning: {
          color: "var(--color-status-warn-deep)",
          borderColor: "rgb(180 83 9 / 22%)",
          background: "linear-gradient(112deg, var(--color-paper), #fffaf2)",
          boxShadow:
            "inset 3px 0 var(--color-status-warn), 0 4px 14px rgb(17 17 17 / 5%)",
          "& .MuiAlert-icon": {
            color: "var(--color-status-warn)",
            backgroundColor: "var(--color-status-warn-soft)",
          },
        },
        standardInfo: {
          color: "var(--color-ink-light)",
          borderColor: "var(--color-border)",
          background: "linear-gradient(112deg, var(--color-paper), #f7f7f7)",
          boxShadow:
            "inset 3px 0 var(--color-ink), 0 4px 14px rgb(17 17 17 / 5%)",
          "& .MuiAlert-icon": {
            color: "var(--color-ink)",
            backgroundColor: "var(--color-surface-muted)",
          },
        },
      },
    },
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
