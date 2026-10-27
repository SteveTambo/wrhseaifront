// Fashion sizes, matching wrhseapi/lib/fashionSizes.ts. A listing uses one
// system: letter sizes, or waist sizes in inches for trousers and jeans,
// stored as "W32" (the jeans label) and never mixed with letters.
export const LETTER_SIZES = ["S", "M", "L", "XL", "XXL"] as const;
export const WAIST_SIZES = [
  26, 27, 28, 29, 30, 31, 32, 33, 34, 36, 38, 40, 42, 44,
].map((inches) => `W${inches}`);
export const FASHION_SIZES: readonly string[] = [
  ...LETTER_SIZES,
  ...WAIST_SIZES,
];

export type FashionSizeSystem = "letter" | "waist";

export const isFashionSize = (size: unknown): size is string =>
  typeof size === "string" && FASHION_SIZES.includes(size);

/** The system a listing's sizes use; letter sizes when none are chosen. */
export const fashionSizeSystem = (
  sizes: readonly string[],
): FashionSizeSystem =>
  sizes.some((size) => WAIST_SIZES.includes(size)) ? "waist" : "letter";
