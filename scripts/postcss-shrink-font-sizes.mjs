// Takes a fixed amount off every font size in our stylesheets at build time,
// so the whole site's type can be resized without editing ~600 declarations.
// Runs before postcss-pxtorem, so it works on the px values as written.
//
// Left alone:
// - !important declarations: the phone rule that holds form fields at 16px
//   (iOS Safari zooms into anything smaller) is one of them.
// - rules aimed at svg: MUI icons are sized with font-size.
// - html rules: the root font size scales the whole UI, not just text.

const PX = /(\d*\.?\d+)px/g;
const REM = /(\d*\.?\d+)rem/g;
const EXEMPT_SELECTOR = /(^|[\s>+~,(])(svg|html)\b/;

// PostCSS re-runs plugins on a declaration that changes (pxtorem rewrites
// every px), so mark each one to shrink it only once.
const DONE = Symbol("shrinkFontSizes");

const round = (value) => Math.round(value * 1000) / 1000;

/**
 * @param {{ byPx?: number, minPx?: number, rootPx?: number }} [options]
 */
export default function shrinkFontSizes({
  byPx = 2,
  minPx = 8,
  rootPx = 16,
} = {}) {
  // Never shrink a value below minPx, and leave anything already under it.
  const shrinkPx = (px) => (px <= minPx ? px : Math.max(minPx, px - byPx));
  return {
    postcssPlugin: "shrink-font-sizes",
    Declaration(decl) {
      const isFontSize =
        decl.prop === "font-size" || decl.prop.startsWith("--font-size");
      if (!isFontSize || decl.important || decl[DONE]) return;
      decl[DONE] = true;
      const selector = decl.parent?.selector || "";
      if (EXEMPT_SELECTOR.test(selector)) return;
      const next = decl.value
        .replace(PX, (_, n) => `${round(shrinkPx(Number(n)))}px`)
        .replace(
          REM,
          (_, n) => `${round(shrinkPx(Number(n) * rootPx) / rootPx)}rem`,
        );
      if (next !== decl.value) decl.value = next;
    },
  };
}
shrinkFontSizes.postcss = true;
