// Keep these canonical keys in sync with wrhseapi/lib/fashionSizes.ts.
export const LETTER_SIZES = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"] as const;
export const WAIST_SIZES = [
  26, 27, 28, 29, 30, 31, 32, 33, 34, 36, 38, 40, 42, 44,
].map((inches) => `W${inches}`);
export const MEN_SHIRT_COLLAR_SIZES = Array.from(
  { length: 10 },
  (_, index) => `C${14 + index * 0.5}`,
);
export const UK_DRESS_SIZES = Array.from(
  { length: 10 },
  (_, index) => `UK ${6 + index * 2}`,
);
export const MEN_SUIT_SIZES = Array.from(
  { length: 11 },
  (_, index) => 34 + index * 2,
).flatMap((chest) => ["S", "R", "L"].map((length) => `${chest}${length}`));
export const FASHION_SIZES: readonly string[] = [
  ...LETTER_SIZES,
  ...WAIST_SIZES,
  ...MEN_SHIRT_COLLAR_SIZES,
  ...UK_DRESS_SIZES,
  ...MEN_SUIT_SIZES,
];

export type FashionSizeSystem =
  "letter" | "waist" | "shirtCollar" | "ukDress" | "menSuit";

export const isFashionSize = (size: unknown): size is string =>
  typeof size === "string" && FASHION_SIZES.includes(size);

/** The system a listing's sizes use; letter sizes when none are chosen. */
export const fashionSizeSystem = (
  sizes: readonly string[],
): FashionSizeSystem => {
  if (sizes.some((size) => WAIST_SIZES.includes(size))) return "waist";
  if (sizes.some((size) => MEN_SHIRT_COLLAR_SIZES.includes(size)))
    return "shirtCollar";
  if (sizes.some((size) => UK_DRESS_SIZES.includes(size))) return "ukDress";
  if (sizes.some((size) => MEN_SUIT_SIZES.includes(size))) return "menSuit";
  return "letter";
};
