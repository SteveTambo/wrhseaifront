// @ts-nocheck
import { expect, it, vi } from "vitest";
import { makeRequest } from "../makeRequest";
import {
  newsletterDismissed,
  saveNewsletterState,
  subscribeNewsletter,
} from "./newsletterApi";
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
it("retires the signup dialog only after the server accepts the address", async () => {
  localStorage.clear();
  makeRequest.post.mockRejectedValueOnce(new Error("offline"));
  await expect(
    subscribeNewsletter({ email: "buyer@example.com" }),
  ).rejects.toThrow();
  expect(newsletterDismissed()).toBe(false);
  makeRequest.post.mockResolvedValueOnce({ data: {} });
  await subscribeNewsletter({ email: "buyer@example.com" });
  expect(newsletterDismissed()).toBe(true);
});
it("closing the dialog in one tab keeps a signup made in another", async () => {
  localStorage.clear();
  makeRequest.post.mockResolvedValueOnce({ data: {} });
  await subscribeNewsletter({ email: "buyer@example.com" });
  saveNewsletterState({ dismissedAt: Date.now() - 8 * 24 * 60 * 60 * 1000 });
  expect(newsletterDismissed()).toBe(true);
});
