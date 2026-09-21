import React, { useState } from "react";
import EastOutlinedIcon from "@mui/icons-material/EastOutlined";
import WestOutlinedIcon from "@mui/icons-material/WestOutlined";
import "./Slider.scss";
import { activateOnKey } from "../../lib/a11y";

// The homepage hero.
//
// These photographs started as camera originals — 15 to 24 megapixels,
// 1.8MB to 5.9MB each — and this slider used to load all five eagerly,
// ~22MB, on every single visit, to fill a viewport that is at most 1600px
// wide. On the connections most of this app's buyers are on that is the
// difference between a hero that paints and one that doesn't. The
// `hero-*` files under public/img are the same photographs at 1600w and
// 800w in WebP (864KB for all five at 1600w, 172KB at 800w) plus a 1600w
// JPEG fallback, and with the lazy loading below a first visit pays for
// slide 1 alone (58KB desktop / 18KB mobile).
const SLIDES = [1, 2, 3, 4, 5];

const Slider = () => {
  const [currentSlide, setCurrentSlide] = useState(0);

  // Wrap on the real slide count. This used to wrap at index 2 while
  // rendering five slides, a leftover from when there were three: the
  // last two were downloaded on every visit (11.7MB of the 22MB above)
  // and then could not be reached by either arrow.
  const prevSlide = () =>
    setCurrentSlide((prev) => (prev === 0 ? SLIDES.length - 1 : prev - 1));
  const nextSlide = () =>
    setCurrentSlide((prev) => (prev === SLIDES.length - 1 ? 0 : prev + 1));

  return (
    <div className="slider">
      <div
        className="container"
        style={{
          // Was a hardcoded 300vw in the stylesheet, which also assumed
          // three slides.
          width: `${SLIDES.length * 100}vw`,
          transform: `translateX(-${currentSlide * 100}vw)`,
        }}
      >
        {SLIDES.map((n, i) => (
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
        ))}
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
