/** @type {Record<string, any>} */
const THEMED_PLACEHOLDERS = {
  beauty: {
    label: "BEAUTY",
    collection: "BEAUTY & SELF-CARE",
    titles: [
      "Skincare finds coming soon",
      "A little self-care is on the way",
      "Independent beauty brands, soon",
      "Makeup finds coming soon",
    ],
    details: ["Skincare", "Self-care", "Indie beauty", "Makeup"],
    illustrations: ["serum", "cream", "dropper", "lipstick"],
  },
  food: {
    label: "FOOD",
    collection: "FOOD & QUICK BITES",
    titles: [
      "Food stalls are coming soon",
      "Fresh drinks on the way",
      "Quick bites, coming soon",
      "More local food to discover",
    ],
    details: ["Fresh picks", "Drinks", "Street food", "Made nearby"],
    illustrations: ["burger", "drink", "fries", "wrap"],
  },
  cinema: {
    label: "CINEMA",
    collection: "MOVIES & SCREENINGS",
    titles: [
      "Tonight's screenings, soon",
      "Movie nights are on the way",
      "Grab your tickets, soon",
      "More to watch, coming soon",
    ],
    details: ["Now showing", "Late show", "Matinee", "Premieres"],
    illustrations: ["ticket", "popcorn", "clapper", "reel"],
  },
};

/** @type {Record<string, (item: string) => string>} */
const ART_LABELS = {
  beauty: (item) => `Illustration of a ${item} beauty product`,
  food: (item) => `Illustration of ${item} from a food stall`,
  cinema: (item) => `Illustration of a cinema ${item}`,
};

export { THEMED_PLACEHOLDERS, ART_LABELS };
