import { describe, expect, it } from "vitest";
import { muiTheme } from "./muiTheme";

// Regression: buttons inside alerts and buttons without a class of their own
// kept MUI's default blue capitals ("TRY AGAIN" on the purple notification).
describe("muiTheme", () => {
  const alertRoot = muiTheme.components?.MuiAlert?.styleOverrides
    ?.root as Record<string, Record<string, unknown>>;

  it("draws actions inside an alert in the alert's own text colour", () => {
    const key = Object.keys(alertRoot).find((selector) =>
      selector.includes(".MuiAlert-message .MuiButton-root"),
    );
    expect(key).toBeDefined();
    expect(alertRoot[key!]).toMatchObject({
      color: "inherit",
      textTransform: "none",
      textDecoration: "underline",
    });
    expect(alertRoot["& .MuiAlert-message button:not([class])"]).toMatchObject({
      color: "inherit",
      background: "none",
      border: 0,
    });
  });

  it("gives plain buttons sentence case and the site's ink, not MUI blue", () => {
    expect(muiTheme.palette.primary.main).toBe("#111111");
    expect(muiTheme.components?.MuiButton?.styleOverrides?.root).toMatchObject({
      textTransform: "none",
      fontWeight: 700,
    });
  });
});
