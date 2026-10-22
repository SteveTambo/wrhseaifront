import { fetchCarouselSlides } from "../api/advertisingApi";
import type { CarouselSlide } from "../api/advertisingApi";

// The homepage asks for the carousel as soon as the bundle runs, before React
// has hydrated, instead of waiting for the slider's own effect. The slider
// takes this request over (once) rather than sending a second.
let early: Promise<CarouselSlide[]> | null = null;

export function startCarouselPrefetch() {
  if (early) return;
  early = fetchCarouselSlides({ throwOnFailure: true });
  // The slider handles the failure; this only keeps it from being unhandled
  // if the page never mounts one.
  early.catch(() => {});
}

export function takeCarouselPrefetch() {
  const request = early;
  early = null;
  return request;
}
