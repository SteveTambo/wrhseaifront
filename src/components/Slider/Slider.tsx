import { useEffect, useLayoutEffect, useState } from "react";
import { useTranslation } from "../../i18n";
import EastOutlinedIcon from "@mui/icons-material/EastOutlined";
import WestOutlinedIcon from "@mui/icons-material/WestOutlined";
import "./Slider.scss";
import { activateOnKey } from "../../lib/a11y";
import { fetchCarouselSlides } from "../../api/advertisingApi";
import type { CarouselSlide } from "../../api/advertisingApi";
import { cloudinaryUrl } from "../../lib/cloudinaryImage";
import { readCarouselCache, writeCarouselCache } from "../../lib/carouselCache";
import { takeCarouselPrefetch } from "../../lib/carouselPrefetch";
import { isSafeAdLink, isSafeStorefrontPath } from "../../lib/adLink";

// Homepage hero. The hero-* images in public/img are 1600w and 800w WebP
// with a 1600w JPEG fallback. Only the first slide loads up front (58KB
// desktop, 18KB mobile); the rest load lazily.
//
// Merchants pay to run photos here (profile → Advertising). The API says which
// are live this month, by slot (1 to 5). A slot with none, or whose photo
// fails to load, keeps the default photo, so the carousel is never empty and
// the prerendered page needs no rebuild when a month turns over.
const SLIDES = [1, 2, 3, 4, 5];

// useLayoutEffect on the server only logs a warning; it never runs there.
const useBeforePaint =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

type DisplayCarouselSlide = Omit<CarouselSlide, "alt"> & {
  alt?: string | null;
};
type SlidesBySlot = Partial<Record<number, DisplayCarouselSlide>>;

const bySlot = (slides: DisplayCarouselSlide[]): SlidesBySlot =>
  slides.reduce<SlidesBySlot>((result, slide) => {
    if (SLIDES.includes(slide.slot)) result[slide.slot] = slide;
    return result;
  }, {});

const Slider = () => {
  const { t } = useTranslation();
  const [currentSlide, setCurrentSlide] = useState(0);
  // slot number -> { url, alt } for each slot a live advertisement fills.
  const [ads, setAds] = useState<SlidesBySlot>({});

  // slot -> true once that advertisement's photo has loaded. Until then the
  // default photo stays on screen underneath, so the slot is never blank.
  const [loadedAds, setLoadedAds] = useState<Record<number, boolean>>({});
  const [instantAds, setInstantAds] = useState<Record<number, boolean>>({});
  // True once the API has answered (or failed), so "no advertisement for the
  // first slot" is a fact and not just "not here yet".
  const [settled, setSettled] = useState(false);
  // The photos behind slides 2 to 5 are skipped by the browser until this is
  // set (see Slider.scss), so they don't compete with the first photo and the
  // page's scripts. Set a few seconds after load, or on the first arrow tap.
  const [armed, setArmed] = useState(false);

  // The prerendered page always carries the default photos. If this browser
  // remembers what was live last time, put it in before the first paint, so a
  // returning visitor doesn't see the default photo and then the paid one.
  useBeforePaint(() => {
    const remembered = readCarouselCache();
    if (remembered?.length) setAds(bySlot(remembered));
  }, []);

  useEffect(() => {
    let cancelled = false;
    // Started before hydration when the page was opened on "/".
    const request =
      takeCarouselPrefetch() ?? fetchCarouselSlides({ throwOnFailure: true });
    request
      .then((slides) => {
        // An answer, even "none are live", replaces what was remembered. A
        // failed request leaves it alone: not knowing isn't "no ads".
        writeCarouselCache(slides);
        if (cancelled) return;
        setAds(bySlot(slides));
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setSettled(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // public/early-carousel.js hides the default first photo (html[data-hero-ad])
  // when a paid one is remembered. Show the default again only once the paid
  // one is up, or it is known there isn't one; the stylesheet also reveals it
  // after a few seconds on its own.
  const firstAd = ads[SLIDES[0]];
  const firstAdLoaded = Boolean(loadedAds[SLIDES[0]]);
  useEffect(() => {
    if (firstAdLoaded || (settled && !firstAd))
      document.documentElement.removeAttribute("data-hero-ad");
  }, [firstAdLoaded, firstAd, settled]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const arm = () => {
      timer = setTimeout(() => setArmed(true), 2500);
    };
    if (document.readyState === "complete") arm();
    else window.addEventListener("load", arm, { once: true });
    return () => {
      window.removeEventListener("load", arm);
      clearTimeout(timer);
    };
  }, []);

  const markLoaded = (slot: number, instant: boolean) => {
    setLoadedAds((current) =>
      current[slot] ? current : { ...current, [slot]: true },
    );
    if (instant)
      setInstantAds((current) =>
        current[slot] ? current : { ...current, [slot]: true },
      );
  };

  const dropAd = (slot: number) => {
    setAds(
      (current) =>
        Object.fromEntries(
          Object.entries(current).filter(([key]) => Number(key) !== slot),
        ) as SlidesBySlot,
    );
    setLoadedAds((current) => ({ ...current, [slot]: false }));
  };

  const prevSlide = () => {
    setArmed(true);
    setCurrentSlide((prev) => (prev === 0 ? SLIDES.length - 1 : prev - 1));
  };
  const nextSlide = () => {
    setArmed(true);
    setCurrentSlide((prev) => (prev === SLIDES.length - 1 ? 0 : prev + 1));
  };
  const activeAd = ads[SLIDES[currentSlide]];
  const activeExternalLink =
    activeAd?.link && isSafeAdLink(activeAd.link) ? activeAd.link : null;
  const activeStorePath =
    activeAd?.storePath && isSafeStorefrontPath(activeAd.storePath)
      ? activeAd.storePath
      : null;
  const activeLearnMoreHref =
    activeExternalLink ??
    activeStorePath ??
    (activeAd?.storeSlug
      ? `/store/${encodeURIComponent(activeAd.storeSlug)}`
      : null);

  return (
    <div className={`slider${armed ? " slider--armed" : ""}`}>
      <span className="slider__editorPick">{t("slider.editorPick")}</span>
      <div className={`container container--slide-${currentSlide}`}>
        {SLIDES.map((n, i) => {
          const ad = ads[n];
          const adImage = ad && (
            <img
              key={`ad-${ad.url}`}
              className={`slider__ad${loadedAds[n] ? " isLoaded" : ""}${instantAds[n] ? " isInstant" : ""}`}
              src={cloudinaryUrl(ad.url, 1600)}
              srcSet={`${cloudinaryUrl(ad.url, 800)} 800w, ${cloudinaryUrl(ad.url, 1600)} 1600w`}
              sizes="100vw"
              alt={ad.alt || ""}
              loading={i === 0 ? "eager" : "lazy"}
              decoding={i === 0 ? "sync" : "async"}
              ref={(el) => {
                if (!loadedAds[n] && el?.complete && el.naturalWidth > 0)
                  markLoaded(n, true);
              }}
              onLoad={() => markLoaded(n, false)}
              onError={() => dropAd(n)}
            />
          );
          // The first slide keeps its default photo under the advertisement
          // for good; the others, off screen, swap it outright.
          const showDefault = i === 0 || !ad;
          return (
            <div className="slider__slot" key={n}>
              {showDefault && (
                <picture>
                  <source
                    type="image/webp"
                    srcSet={`/img/hero-${n}-800.webp 800w, /img/hero-${n}-1600.webp 1600w`}
                    sizes="100vw"
                  />
                  <img
                    src={`/img/hero-${n}-1600.jpg`}
                    alt=""
                    // Only the visible slide is worth the bandwidth up front;
                    // the rest are behind an arrow tap that may never come.
                    loading={i === 0 ? "eager" : "lazy"}
                    fetchPriority={i === 0 ? "high" : "low"}
                    decoding={i === 0 ? "sync" : "async"}
                  />
                </picture>
              )}
              {adImage}
            </div>
          );
        })}
      </div>
      {activeAd && activeLearnMoreHref && (
        <a
          className="slider__learnMore"
          href={activeLearnMoreHref}
          target={activeExternalLink ? "_blank" : undefined}
          rel={activeExternalLink ? "noopener noreferrer" : undefined}
        >
          {t("slider.learnMore")}
        </a>
      )}
      <div className="icons">
        <div
          className="icon"
          role="button"
          tabIndex={0}
          aria-label={t("slider.previous")}
          onClick={prevSlide}
          onKeyDown={activateOnKey(prevSlide)}
        >
          <WestOutlinedIcon />
        </div>
        <div
          className="icon"
          role="button"
          tabIndex={0}
          aria-label={t("slider.next")}
          onClick={nextSlide}
          onKeyDown={activateOnKey(nextSlide)}
        >
          <EastOutlinedIcon />
        </div>
      </div>
    </div>
  );
};

export default Slider;
