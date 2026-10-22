import type { KeyboardEvent } from "react";

/**
 * Keyboard handler for a non-<button> element that has `role="button"`:
 * Enter and Space activate it, like a real button. Prefer a real <button>
 * for new UI; this exists for elements whose existing CSS assumes a div/img.
 */
export function activateOnKey(
  activate: (event: KeyboardEvent) => void,
): (event: KeyboardEvent) => void {
  return (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      activate(event);
    }
  };
}
