// Runs before the first paint, from the document head (a same-origin file,
// because the CSP allows no inline script). Only on the homepage.
//
// If this browser remembers a live advertisement for the first slide (the
// cache src/lib/carouselCache.js writes), mark <html> so the stylesheet hides
// the prerendered default photo, and start downloading the advertisement. The
// slider takes over once React has loaded and clears the mark. The stylesheet
// reveals the default photo by itself after a few seconds, so a script that
// never arrives can't leave the hero empty.
//
// Keep the cache key, its 6-hour limit and the Cloudinary transform in step
// with src/lib/carouselCache.js and src/lib/cloudinaryImage.js; the test
// src/lib/earlyCarousel.test.js runs this file against both.
(function () {
  var preloadImage = function (href, srcset) {
    var link = document.createElement("link");
    link.rel = "preload";
    link.as = "image";
    link.href = href;
    if (srcset) {
      link.setAttribute("imagesrcset", srcset);
      link.setAttribute("imagesizes", "100vw");
    }
    link.setAttribute("fetchpriority", "high");
    document.head.appendChild(link);
  };
  var preloadDefault = function () {
    preloadImage(
      "/img/hero-1-1600.webp",
      "/img/hero-1-800.webp 800w, /img/hero-1-1600.webp 1600w"
    );
  };

  try {
    if (location.pathname !== "/") return;
    var saved = JSON.parse(localStorage.getItem("wrhse_carousel") || "null");
    var now = Date.now();
    var ad = null;
    if (
      !saved ||
      !Array.isArray(saved.slides) ||
      !isFinite(saved.at) ||
      now < saved.at ||
      now - saved.at > 6 * 60 * 60 * 1000
    ) {
      saved = null;
    }
    if (saved) {
      for (var i = 0; i < saved.slides.length; i++) {
        var slide = saved.slides[i];
        if (slide && slide.slot === 1 && /^https?:\/\//.test(slide.url)) {
          ad = slide;
          break;
        }
      }
    }
    if (!ad) {
      preloadDefault();
      return;
    }

    var width = function (px) {
      var marker = "/upload/";
      var at = ad.url.indexOf(marker);
      if (ad.url.indexOf("res.cloudinary.com") === -1 || at === -1)
        return ad.url;
      var split = at + marker.length;
      return (
        ad.url.slice(0, split) + "w_" + px + ",q_auto,f_auto/" + ad.url.slice(split)
      );
    };

    document.documentElement.setAttribute("data-hero-ad", "1");
    preloadImage(
      width(1600),
      width(800) + " 800w, " + width(1600) + " 1600w"
    );
  } catch {
    // Storage blocked or damaged: preload the default photo shown by the slider.
    preloadDefault();
  }
})();
