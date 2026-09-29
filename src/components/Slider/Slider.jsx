// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React, { useState } from "react";
import EastOutlinedIcon from "@mui/icons-material/EastOutlined";
import WestOutlinedIcon from "@mui/icons-material/WestOutlined";
import "./Slider.scss";
import { activateOnKey } from "../../lib/a11y";

// Homepage hero. The hero-* images in public/img are 1600w and 800w WebP
// with a 1600w JPEG fallback. Only the first slide loads up front (58KB
// desktop, 18KB mobile); the rest load lazily.
const SLIDES = [1, 2, 3, 4, 5];

const Slider = () => {
  const [currentSlide, setCurrentSlide] = useState(0);

  const prevSlide = () =>
    setCurrentSlide((prev) => (prev === 0 ? SLIDES.length - 1 : prev - 1));
  const nextSlide = () =>
    setCurrentSlide((prev) => (prev === SLIDES.length - 1 ? 0 : prev + 1));

  return (
    <div className="slider">
      <div className={`container container--slide-${currentSlide}`}>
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
