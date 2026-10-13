// @ts-nocheck
import React, { useEffect, useState } from "react";
import EastOutlinedIcon from "@mui/icons-material/EastOutlined";
import WestOutlinedIcon from "@mui/icons-material/WestOutlined";
import "./Slider.scss";
import { activateOnKey } from "../../lib/a11y";
import { fetchCarouselSlides } from "../../api/advertisingApi";
import { cloudinaryUrl } from "../../lib/cloudinaryImage";

// Homepage hero. The hero-* images in public/img are 1600w and 800w WebP
// with a 1600w JPEG fallback. Only the first slide loads up front (58KB
// desktop, 18KB mobile); the rest load lazily.
//
// Merchants pay to run photos here (profile → Advertising). The API says which
// are live this month, by slot (1 to 5). A slot with none, or whose photo
// fails to load, keeps the default photo, so the carousel is never empty and
// the prerendered page needs no rebuild when a month turns over.
const SLIDES = [1, 2, 3, 4, 5];

const Slider = () => {
  const [currentSlide, setCurrentSlide] = useState(0);
  // slot number -> { url, alt } for each slot a live advertisement fills.
  const [ads, setAds] = useState({});

  useEffect(() => {
    let cancelled = false;
    fetchCarouselSlides().then((slides) => {
      if (cancelled || !slides.length) return;
      setAds(
        Object.fromEntries(
          slides
            .filter((slide) => SLIDES.includes(slide.slot))
            .map((slide) => [slide.slot, slide]),
        ),
      );
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const dropAd = (slot) =>
    setAds((current) =>
      Object.fromEntries(
        Object.entries(current).filter(([key]) => Number(key) !== slot),
      ),
    );

  const prevSlide = () =>
    setCurrentSlide((prev) => (prev === 0 ? SLIDES.length - 1 : prev - 1));
  const nextSlide = () =>
    setCurrentSlide((prev) => (prev === SLIDES.length - 1 ? 0 : prev + 1));

  return (
    <div className="slider">
      <div className={`container container--slide-${currentSlide}`}>
        {SLIDES.map((n, i) =>
          ads[n] ? (
            <img
              key={`ad-${ads[n].url}`}
              className="slider__ad"
              src={cloudinaryUrl(ads[n].url, 1600)}
              srcSet={`${cloudinaryUrl(ads[n].url, 800)} 800w, ${cloudinaryUrl(ads[n].url, 1600)} 1600w`}
              sizes="100vw"
              alt={ads[n].alt || ""}
              loading={i === 0 ? "eager" : "lazy"}
              decoding={i === 0 ? "sync" : "async"}
              onError={() => dropAd(n)}
            />
          ) : (
            <picture key={n}>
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
                fetchpriority={i === 0 ? "high" : "low"}
                decoding={i === 0 ? "sync" : "async"}
              />
            </picture>
          ),
        )}
      </div>
      <div className="icons">
        <div
          className="icon"
          role="button"
          tabIndex={0}
          aria-label="Previous slide"
          onClick={prevSlide}
          onKeyDown={activateOnKey(prevSlide)}
        >
          <WestOutlinedIcon />
        </div>
        <div
          className="icon"
          role="button"
          tabIndex={0}
          aria-label="Next slide"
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
