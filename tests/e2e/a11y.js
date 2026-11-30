import { expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

export function contrastRatio(foreground, background) {
  const channels = (color) => {
    const match = color.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (!match) throw new Error(`Unsupported CSS color token: ${color}`);
    const hex =
      match[1].length === 3
        ? [...match[1]].map((channel) => channel + channel).join("")
        : match[1];
    return [0, 2, 4].map((offset) =>
      Number.parseInt(hex.slice(offset, offset + 2), 16),
    );
  };
  const luminance = (color) =>
    channels(color)
      .map((channel) => {
        const value = channel / 255;
        return value <= 0.04045
          ? value / 12.92
          : ((value + 0.055) / 1.055) ** 2.4;
      })
      .reduce(
        (sum, channel, index) =>
          sum + channel * [0.2126, 0.7152, 0.0722][index],
        0,
      );
  const values = [luminance(foreground), luminance(background)].sort(
    (first, second) => second - first,
  );
  return (values[0] + 0.05) / (values[1] + 0.05);
}

export async function scan(page, name, { knownViolations = [], include } = {}) {
  const builder = new AxeBuilder({ page }).withTags(WCAG_TAGS);
  if (include) builder.include(include);

  const { violations } = await builder.analyze();
  const known = new Set(knownViolations);
  const found = new Set(violations.map((violation) => violation.id));
  const unexpected = violations.filter((violation) => !known.has(violation.id));

  expect(
    unexpected.map(
      ({ id, impact, help, nodes }) =>
        `${id} (${impact}): ${help}\n` +
        nodes
          .slice(0, 3)
          .map((node) => `    ${node.target.join(" ")}`)
          .join("\n"),
    ),
    `New accessibility violations on ${name}`,
  ).toEqual([]);

  const fixed = [...known].filter((id) => !found.has(id));
  expect(
    fixed,
    `${name}: these violations no longer reproduce, remove them from KNOWN_VIOLATIONS`,
  ).toEqual([]);
}
