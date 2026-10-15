import { useEffect, useRef, useState } from "react";

/** Owns navbar scroll styling and the measured height consumed by the cart. */
export default function useNavbarScroll() {
  const [scrolled, setScrolled] = useState(false);
  const navRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return undefined;
    const publish = (height: number) =>
      document.documentElement.style.setProperty("--navTotalH", `${height}px`);
    publish(nav.offsetHeight);
    const observer = new ResizeObserver(([entry]) =>
      publish((entry.target as HTMLElement).offsetHeight),
    );
    observer.observe(nav);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return { scrolled, navRef };
}
