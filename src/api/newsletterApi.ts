import { makeRequest } from "../makeRequest";

const STORAGE_KEY = "wrhse.newsletter.v1";
// Closing the dialog only snoozes it; subscribing retires it for good.
const COOLDOWN = 7 * 24 * 60 * 60 * 1000;

type NewsletterState = { subscribed?: boolean; dismissedAt?: number };

/** @returns {NewsletterState} */
function readNewsletterState(): NewsletterState {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") || {};
  } catch {
    return {};
  }
}

/** Merges, so closing the dialog in one tab keeps a signup made in another. */
/** @param {NewsletterState} value */
export function saveNewsletterState(value: NewsletterState): void {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...readNewsletterState(), ...value }),
    );
  } catch {
    /* Private browsing can disable storage. */
  }
}

/** True if this browser has subscribed, or closed the dialog within a week. */
export function newsletterDismissed(): boolean {
  const state = readNewsletterState();
  return Boolean(
    state.subscribed || Date.now() - (state.dismissedAt || 0) < COOLDOWN,
  );
}

/** @param {{ email: string, interests?: string[], source?: string }} options */
export async function subscribeNewsletter({
  email,
  interests = [],
  source = "newsletter-dialog",
}: {
  email: string;
  interests?: string[];
  source?: string;
}) {
  const { data } = await makeRequest.post("/newsletter", {
    email,
    interests,
    source,
    consent: true,
  });
  // Any successful signup, including the footer form, retires the dialog.
  saveNewsletterState({ subscribed: true });
  return data;
}
