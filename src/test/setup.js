// Adds the DOM matchers (toBeInTheDocument, toBeDisabled, ...) that the
// component tests below read much better with.
import "@testing-library/jest-dom/vitest";
import { StyleSheet } from "@emotion/sheet";

// Emotion (MUI) injects one <style> element per rule, and jsdom's
// getComputedStyle re-scans every one of them on each call, which the role
// queries and user-event's pointer checks make constantly. Skipping the
// injection halved the CPU time of the form-heavy files (the full run went
// from about 4 minutes to under 2). jsdom does no layout, and MUI's hidden
// states that matter to tests (Modal, Fade) are inline styles, not stylesheet
// rules. A test that needs real CSS can restore the original insert.
StyleSheet.prototype.insert = function () {};
