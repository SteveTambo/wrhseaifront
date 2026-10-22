import { localStore } from "./safeStorage";

// The last homepage-carousel answer, kept so the next visit can show a paid
// photo in the very first paint instead of the default one for as long as the
// API takes to answer. The API is still asked every time and its answer
// replaces this one, so an advertisement that has ended is shown for at most
// as long as that request takes. Stale beyond MAX_AGE_MS counts as unknown.
const KEY = "wrhse_carousel";
const MAX_AGE_MS = 6 * 60 * 60 * 1000;

export type CachedSlide = { slot: number; url: string; alt?: string | null };

type SavedCarousel = { at?: unknown; slides?: unknown } | null;

/** @returns null when nothing fresh is remembered */
export function readCarouselCache(now = Date.now()): CachedSlide[] | null {
  try {
    const saved: SavedCarousel = JSON.parse(
      localStore.get(KEY, "null") ?? "null",
    );
    if (
      !saved ||
      !Array.isArray(saved.slides) ||
      typeof saved.at !== "number" ||
      !Number.isFinite(saved.at) ||
      now < saved.at ||
      now - saved.at > MAX_AGE_MS
    ) {
      return null;
    }
    return (saved.slides as Array<Partial<CachedSlide> | null>).filter(
      (slide): slide is CachedSlide =>
        !!slide &&
        Number.isInteger(slide.slot) &&
        typeof slide.url === "string" &&
        /^https?:\/\//.test(slide.url),
    );
  } catch {
    return null;
  }
}

export function writeCarouselCache(slides: CachedSlide[], now = Date.now()) {
  localStore.set(
    KEY,
    JSON.stringify({
      at: now,
      slides: slides.map(({ slot, url, alt }) => ({ slot, url, alt })),
    }),
  );
}
