import { useEffect, useRef, useState } from "react";

/** Owns navbar scroll styling and the measured height consumed by the cart. */
export default function useNavbarScroll() {
  const [scrolled, setScrolled] = useState(false);
  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return undefined;
    const rootStyle = document.documentElement.style;
    const previousHeight = rootStyle.getPropertyValue("--navTotalH");
    const publish = (height: number) =>
      rootStyle.setProperty("--navTotalH", `${height}px`);
    publish(nav.offsetHeight);
    const observer = new ResizeObserver(() => publish(nav.offsetHeight));
    observer.observe(nav);
    return () => {
      observer.disconnect();
      if (previousHeight) rootStyle.setProperty("--navTotalH", previousHeight);
      else rootStyle.removeProperty("--navTotalH");
    };
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return { scrolled, navRef };
}
