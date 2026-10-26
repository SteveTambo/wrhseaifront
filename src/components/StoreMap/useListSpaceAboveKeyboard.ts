import { useEffect, useState, type RefObject } from "react";

const GUTTER = 12;
// Enough for about three country rows, so a nearly full screen never leaves a
// sliver of a list.
const MIN_SPACE = 132;

// The room a dropdown has between the bottom of its field and the bottom of
// what the user can actually see. On iOS the keyboard overlays the page rather
// than resizing it, so the layout viewport still reports the full height and
// only the visual viewport knows where the keyboard starts.
export function listSpaceBelow(input: {
  fieldBottom: number;
  top: number;
  height: number;
}) {
  return Math.max(
    MIN_SPACE,
    input.top + input.height - input.fieldBottom - GUTTER,
  );
}

// Tracks that room, in px, while `open`. Undefined when the browser has no
// visual viewport, in which case the CSS fallback heights apply.
export function useListSpaceAboveKeyboard(
  open: boolean,
  fieldRef: RefObject<HTMLElement | null>,
) {
  const [space, setSpace] = useState<number | undefined>();

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!open || !viewport) {
      setSpace(undefined);
      return;
    }
    const measure = () => {
      const field = fieldRef.current;
      if (!field) return;
      setSpace(
        listSpaceBelow({
          fieldBottom: field.getBoundingClientRect().bottom,
          top: viewport.offsetTop,
          height: viewport.height,
        }),
      );
    };
    measure();
    viewport.addEventListener("resize", measure);
    viewport.addEventListener("scroll", measure);
    return () => {
      viewport.removeEventListener("resize", measure);
      viewport.removeEventListener("scroll", measure);
    };
  }, [open, fieldRef]);

  return space;
}
