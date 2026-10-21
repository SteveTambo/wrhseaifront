import { useEffect, useState } from "react";
import type { RefObject } from "react";

/**
 * Whether the tiles overflow the strip, so the arrows only show when there is
 * something to scroll. `deps` are what change the tile count.
 */
export function useCanScroll(
  track: RefObject<HTMLElement | null>,
  deps: readonly unknown[],
) {
  const [canScroll, setCanScroll] = useState(true);
  useEffect(() => {
    const element = track.current;
    if (!element) return;
    const measure = () => {
      // A track with no width (not laid out yet, or jsdom) tells us nothing.
      if (element.clientWidth === 0) return;
      setCanScroll(element.scrollWidth > element.clientWidth + 1);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track, ...deps]);
  return canScroll;
}
