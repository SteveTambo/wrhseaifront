export const HOME_AREA_SPOTLIGHTS = [
  {
    slug: "food",
    name: "Food",
    eyebrow: "ORDER · SCAN · COLLECT",
    description:
      "Food stalls can take digital orders, scan to verify payment and hand each one over for quick collection.",
    browseLabel: "Explore Food",
  },
  {
    slug: "sneakers",
    name: "Sneakers",
    eyebrow: "THE SNEAKER EDIT",
    description:
      "Discover fresh sneakers and streetwear staples from independent stores on WRHSE.",
    browseLabel: "Explore Sneakers",
  },
  {
    slug: "beauty",
    name: "Beauty",
    eyebrow: "THE BEAUTY EDIT",
    description:
      "Skincare, makeup and self-care finds from independent beauty stores on WRHSE.",
    browseLabel: "Explore Beauty",
  },
  {
    slug: "cinema",
    name: "Cinema",
    eyebrow: "MOVIES · TICKETS · ADMISSION",
    description:
      "Find a screening, buy your movie tickets and scan at the door. Order cinema snacks separately from the same storefront.",
    browseLabel: "Explore Cinema",
  },
  {
    slug: "books-and-comics",
    name: "Books and Comics",
    eyebrow: "READ · COLLECT · DISCOVER",
    description:
      "Explore comics, graphic novels and stories from independent bookshops on WRHSE.",
    browseLabel: "Explore Books & Comics",
  },
];

export const HOME_AREA_SPOTLIGHT_SLUGS = new Set(
  HOME_AREA_SPOTLIGHTS.map(({ slug }) => slug),
);
