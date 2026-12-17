export type CharacterId =
  | "collector"
  | "owl"
  | "rabbit"
  | "regular"
  | "diver"
  | "explorer"
  | "surfer"
  | "minimalist";
export type Character = {
  id: CharacterId;
  title: string;
  caption: string;
  alt: string;
};
export const characters: Record<CharacterId, Character> = {
  collector: {
    id: "collector",
    title: "The Tab Collector",
    caption: "Just one more for the collection.",
    alt: "A magpie gripping a fan of lime browser tabs",
  },
  owl: {
    id: "owl",
    title: "The Night Owl",
    caption: "The night is still young.",
    alt: "An owl peering over a lime laptop",
  },
  rabbit: {
    id: "rabbit",
    title: "The Rabbit Holer",
    caption: "Down another little rabbit hole.",
    alt: "A rabbit diving into a browser window",
  },
  regular: {
    id: "regular",
    title: "The Regular",
    caption: "Right back where it feels familiar.",
    alt: "A pigeon on a windowsill beside a mug",
  },
  diver: {
    id: "diver",
    title: "The Deep Diver",
    caption: "A little deeper every time.",
    alt: "A helmeted explorer among floating browser windows",
  },
  explorer: {
    id: "explorer",
    title: "The Explorer",
    caption: "Always another corner to explore.",
    alt: "A walking compass with hiking boots",
  },
  surfer: {
    id: "surfer",
    title: "The Channel Surfer",
    caption: "Go where the next wave takes you.",
    alt: "A surfer riding a curled paper receipt",
  },
  minimalist: {
    id: "minimalist",
    title: "The Minimalist",
    caption: "One tab, plenty of room.",
    alt: "A tortoise carrying a single lime tab",
  },
};
