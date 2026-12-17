import {
  characters,
  genericObservation,
  privateJoke,
  visits,
  type CharacterId,
  type Period,
} from "./fixtures";
export type PrintStyle = "original" | "midnight" | "terminal";
export type Ratio = "story" | "portrait" | "square";
export type Selection = {
  mode: "receipt" | "personality";
  names: string[];
  joke: boolean;
  observation: boolean;
  character: boolean;
  personality: CharacterId;
};
export const emptySelection = (): Selection => ({
  mode: "receipt",
  names: [],
  joke: false,
  observation: false,
  character: true,
  personality: "collector",
});
export const maxNames = (ratio: Ratio) => (ratio === "square" ? 4 : 7);
export function selectSite(
  selection: Selection,
  key: string,
  selected: boolean,
): Selection {
  return {
    ...selection,
    names: selected
      ? [...new Set([...selection.names, key])]
      : selection.names.filter((name) => name !== key),
    joke: selection.joke && (key !== "youtube.com" || selected),
  };
}
export type PublicReceipt = {
  mode: "receipt";
  period: Period["kind"];
  date: string;
  printDate: string;
  total: number;
  opens: number;
  siteCount: number;
  visits: number;
  longest: number;
  rows: { key: string; minutes: number }[];
  hiddenMinutes: number;
  character?: CharacterId;
  observation?: string;
  joke?: string;
};
export type PublicPersonality = { mode: "personality"; character: CharacterId };
export type PublicPrint = PublicReceipt | PublicPersonality;

export function project(
  period: Period,
  selection: Selection,
  ratio: Ratio,
  voiceOn: boolean,
  siteHumor = true,
): PublicPrint {
  if (selection.mode === "personality")
    return { mode: "personality", character: selection.personality };
  const rows = period.sites
    .filter((site) => selection.names.includes(site.key))
    .map(({ key, minutes }) => ({ key, minutes }));
  if (rows.length > maxNames(ratio))
    throw new Error("Hide a website before changing format.");
  return {
    mode: "receipt",
    period: period.kind,
    date: period.date,
    printDate: period.printDate,
    total: period.total,
    opens: period.opens,
    siteCount: period.sites.length,
    visits: visits(period),
    longest: period.longest,
    rows,
    hiddenMinutes:
      period.total - rows.reduce((sum, row) => sum + row.minutes, 0),
    character: selection.character ? period.character : undefined,
    observation:
      voiceOn && selection.observation ? genericObservation : undefined,
    joke:
      voiceOn &&
      siteHumor &&
      selection.joke &&
      rows.some((row) => row.key === "youtube.com" && row.minutes >= 60)
        ? privateJoke
        : undefined,
  };
}
export function filename(model: PublicPrint) {
  return model.mode === "personality"
    ? "internetreceipt-fictional-personality.png"
    : `internetreceipt-fictional-${model.date}-${model.period}.png`;
}
export const characterFor = (id: CharacterId) => characters[id];
