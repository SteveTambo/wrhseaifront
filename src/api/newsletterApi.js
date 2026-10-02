import { makeRequest } from "../makeRequest";

const STORAGE_KEY = "wrhse.newsletter.v1";

function readNewsletterState() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch {
    return {};
  }
}

export function saveNewsletterState(value) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
  } catch {
    /* Private browsing can disable storage. */
  }
}

/** True once this browser has subscribed or closed the signup dialog. */
export function newsletterDismissed() {
  const state = readNewsletterState();
  return Boolean(state.subscribed || state.dismissedAt);
}

/** @param {{ email: string, interests?: string[], source?: string }} options */
export async function subscribeNewsletter({
  email,
  interests = [],
  source = "newsletter-dialog",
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
