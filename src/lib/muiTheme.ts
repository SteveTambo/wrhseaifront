import { createTheme } from "@mui/material/styles";

// A button or link inside an alert reads as part of the message: the alert's
// own text colour, bold and underlined. Left alone, MUI drew it in its default
// blue capitals, unreadable on the purple notification surface.
const alertInlineAction = {
  color: "inherit",
  font: "inherit",
  fontWeight: 700,
  textTransform: "none",
  letterSpacing: 0,
  textDecoration: "underline",
  textUnderlineOffset: "3px",
  minWidth: 0,
  padding: "0 4px",
  verticalAlign: "baseline",
  "&:hover, &.Mui-focusVisible": {
    backgroundColor: "transparent",
    textDecoration: "underline",
    opacity: 0.85,
  },
};

const notificationAlertVariant = {
  color: "var(--color-notification-on)",
  backgroundColor: "var(--color-notification)",
  "& .MuiAlert-icon": {
    color: "var(--color-notification-on)",
    backgroundColor: "var(--color-notification-icon-surface)",
  },
};

// Shared by main.jsx and entry-server.jsx so prerendered pages match.
// MUI styles itself from JS, so the build steps that resize our stylesheets
// (px to rem, and 1px off every font size; see vite.config) never reach it.
// This keeps MUI in step: type 1px smaller than MUI's defaults (base 14px to
// 13px, body text 16px to 15px), and spacing in rem so it follows the
// desktop scale set on <html> in app.scss.
export const muiTheme = createTheme({
  // MUI's default blue never matched the storefront: anything left on the
  // default colour (spinners, checkboxes, focus rings, plain buttons) uses the
  // site's ink instead.
  palette: {
    primary: { main: "#111111", contrastText: "#ffffff" },
  },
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
          border: "1px solid var(--color-notification-edge)",
          borderRadius: "12px",
          padding: "10px 14px",
          color: "var(--color-notification-on)",
          backgroundColor: "var(--color-notification)",
          boxShadow: "0 4px 14px var(--color-notification-shadow)",
          fontSize: "0.875rem",
          lineHeight: 1.45,
          "& .MuiAlert-icon": {
            color: "var(--color-notification-on)",
            backgroundColor: "var(--color-notification-icon-surface)",
          },
          "& .MuiAlert-message .MuiButton-root, & .MuiAlert-action .MuiButton-root, & .MuiAlert-message a":
            alertInlineAction,
          // A bare <button> (store setup's Retry links) had the browser's
          // grey box and system font. One with its own class keeps its look.
          "& .MuiAlert-message button:not([class])": {
            ...alertInlineAction,
            border: 0,
            background: "none",
            cursor: "pointer",
            "&:disabled": { cursor: "default", opacity: 0.6 },
          },
        },
        action: {
          alignItems: "center",
          paddingTop: 0,
          color: "inherit",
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
          backgroundColor: "var(--color-notification-icon-surface)",
          color: "var(--color-notification-on)",
        },
        message: {
          minWidth: 0,
          padding: "2px 0",
          fontWeight: 600,
          overflowWrap: "anywhere",
        },
        standardSuccess: notificationAlertVariant,
        standardError: notificationAlertVariant,
        standardWarning: notificationAlertVariant,
        standardInfo: notificationAlertVariant,
        filledSuccess: notificationAlertVariant,
        filledError: notificationAlertVariant,
        filledWarning: notificationAlertVariant,
        filledInfo: notificationAlertVariant,
      },
    },
    // Buttons without a class of their own (dialog Close and Retry, for one)
    // follow the storefront: sentence case, bold, ink, rounded.
    MuiButton: {
      styleOverrides: {
        root: {
          fontFamily: "inherit",
          fontWeight: 700,
          textTransform: "none",
          letterSpacing: 0,
          borderRadius: "10px",
        },
        textPrimary: {
          color: "var(--color-ink)",
          "&:hover": { backgroundColor: "var(--color-nav-hover)" },
        },
        outlinedPrimary: {
          color: "var(--color-ink)",
          borderColor: "var(--color-ink)",
          "&:hover": {
            borderColor: "var(--color-ink)",
            backgroundColor: "var(--color-nav-hover)",
          },
        },
        containedPrimary: {
          color: "var(--color-paper)",
          backgroundColor: "var(--color-ink)",
          boxShadow: "none",
          "&:hover": {
            backgroundColor: "var(--color-ink-light)",
            boxShadow: "none",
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
  spacing: (factor: number) => `${0.5 * factor}rem`,
});
