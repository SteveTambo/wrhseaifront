// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { expect, it, vi } from "vitest";
import { makeRequest } from "../makeRequest";
import { subscribeNewsletter } from "./newsletterApi";
vi.mock("../makeRequest", () => ({ makeRequest: { post: vi.fn() } }));
it("posts consent, interests and source to the persisted newsletter endpoint", async () => {
  makeRequest.post.mockResolvedValue({ data: { message: "Subscribed" } });
  await subscribeNewsletter({
    email: "buyer@example.com",
    interests: ["Kids"],
  });
  expect(makeRequest.post).toHaveBeenCalledWith("/newsletter", {
    email: "buyer@example.com",
    interests: ["Kids"],
    source: "newsletter-dialog",
    consent: true,
  });
});
