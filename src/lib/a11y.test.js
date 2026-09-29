// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { describe, it, expect, vi } from "vitest";
import { activateOnKey } from "./a11y";

const key = (k) => ({ key: k, preventDefault: vi.fn() });

describe("activateOnKey", () => {
  it.each(["Enter", " "])(
    "activates on %j and prevents the default scroll/submit",
    (k) => {
      const activate = vi.fn();
      const event = key(k);
      activateOnKey(activate)(event);
      expect(activate).toHaveBeenCalledWith(event);
      expect(event.preventDefault).toHaveBeenCalled();
    },
  );

  it.each(["Tab", "Escape", "a", "ArrowLeft"])("ignores %j", (k) => {
    const activate = vi.fn();
    const event = key(k);
    activateOnKey(activate)(event);
    expect(activate).not.toHaveBeenCalled();
    expect(event.preventDefault).not.toHaveBeenCalled();
  });
});
