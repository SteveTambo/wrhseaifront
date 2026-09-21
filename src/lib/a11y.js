/**
 * Keyboard handler for a non-<button> element that has `role="button"`:
 * Enter and Space activate it, like a real button. Prefer a real <button>
 * for new UI; this exists for elements whose existing CSS assumes a div/img.
 * @param {(event: import("react").KeyboardEvent) => void} activate
 * @returns {(event: import("react").KeyboardEvent) => void}
 */
export function activateOnKey(activate) {
  return (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      activate(event);
    }
  };
}
