// These immutable examples are only used by the separate fictional demo build.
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
export type Site = { key: string; minutes: number; visits: number };
export type Period = {
  kind: "day" | "week";
  date: string;
  label: string;
  printDate: string;
  total: number;
  opens: number;
  closes: number;
  longest: number;
  sites: Site[];
  buckets: number[];
  comparison: string;
  coverage: string;
  character: CharacterId;
  evidence: string;
};
const site = (key: string, minutes: number, visits: number): Site => ({
  key,
  minutes,
  visits,
});
export const day: Period = {
  kind: "day",
  date: "2026-12-17",
  label: "Thursday, 17 December 2026",
  printDate: "17 Dec 2026 · so far",
  total: 238,
  opens: 47,
  closes: 32,
  longest: 41,
  sites: [
    site("youtube.com", 84, 8),
    site("github.com", 52, 6),
    site("reddit.com", 38, 5),
    site("wikipedia.org", 23, 3),
    site("figma.com", 21, 2),
    site("spotify.com", 20, 2),
  ],
  buckets: [
    0, 0, 0, 0, 0, 0, 0, 0, 14, 25, 38, 12, 22, 41, 29, 43, 14, 0, 0, 0, 0, 0,
    0, 0,
  ],
  comparison: "12 min more than yesterday through 16:30",
  coverage: "Sample recorded through 16:30 · in progress",
  character: "collector",
  evidence: "47 tabs opened today.",
};
const weekKeys = [
  "youtube.com",
  "github.com",
  "wikipedia.org",
  "reddit.com",
  "figma.com",
  "spotify.com",
  "google.com",
  "notion.so",
  "stackoverflow.com",
  "amazon.com",
  "apple.com",
  "nytimes.com",
  "medium.com",
  "bbc.com",
  "mozilla.org",
  "npmjs.com",
  "vercel.com",
  "codepen.io",
  "canva.com",
  "adobe.com",
  "dribbble.com",
  "behance.net",
  "unsplash.com",
  "archive.org",
  "weather.com",
  "openstreetmap.org",
  "imdb.com",
  "nasa.gov",
  "ted.com",
  "duolingo.com",
  "dictionary.com",
  "w3.org",
];
const weekMinutes = [
  270, 175, 132, 90, 75, 62, 48, 43, 35, 31, 26, 20, 18, 15, 12, 10, 9, 8, 7, 6,
  5, 4, 4, 3, 3, 3, 2, 2, 1, 1, 1, 1,
];
export const week: Period = {
  kind: "week",
  date: "2026-12-07",
  label: "7–13 December 2026",
  printDate: "7–13 Dec 2026",
  total: 1122,
  opens: 242,
  closes: 198,
  longest: 57,
  sites: weekKeys
    .map((key, i) =>
      site(key, weekMinutes[i], Math.max(1, Math.round(weekMinutes[i] / 9))),
    )
    .sort((a, b) => b.minutes - a.minutes || (a.key < b.key ? -1 : 1)),
  buckets: [130, 164, 151, 192, 146, 202, 137],
  comparison: "38 min less than last week",
  coverage: "7 of 7 sample dates · complete week",
  character: "collector",
  evidence: "242 tabs opened across seven active dates.",
};
export const duration = (minutes: number): string => {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return hours ? `${hours}h ${String(rest).padStart(2, "0")}m` : `${rest}m`;
};
export const visits = (period: Period) =>
  period.sites.reduce((total, item) => total + item.visits, 0);
export const privateJoke = "YouTube owes you a loyalty card.";
export const genericObservation = "Your tab bar has switched to fine print.";
