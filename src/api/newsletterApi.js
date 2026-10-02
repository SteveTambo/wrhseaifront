import { makeRequest } from "../makeRequest";

/** @param {{ email: string, interests?: string[], source?: string }} options */
export async function subscribeNewsletter({
  email,
  interests = [],
  source = "newsletter-dialog",
}) {
  return (
    await makeRequest.post("/newsletter", {
      email,
      interests,
      source,
      consent: true,
    })
  ).data;
}
