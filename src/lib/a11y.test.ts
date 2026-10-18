import { describe, it, expect, vi } from "vitest";
import { activateOnKey } from "./a11y";
import type { KeyboardEvent } from "react";

const key = (value: string) =>
  ({ key: value, preventDefault: vi.fn() }) as unknown as KeyboardEvent;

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
