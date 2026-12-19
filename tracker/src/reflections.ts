export const DAILY_REFLECTION_MAX = 500;
export const FOCUS_INTENTION_MAX = 140;
export const FOCUS_REFLECTION_MAX = 400;
export const FOCUS_REFLECTIONS_PER_DAY_MAX = 20;
export const SITE_NOTE_MAX = 240;
export const SITE_NOTES_MAX = 500;

export type FocusReflectionEntry = {
  id: string;
  finishedAt: number;
  mode: 'timed' | 'open';
  plannedMs: number;
  elapsedMs: number;
  intention: string | null;
  reflection: string;
};

export type DailyReflectionRecord = {
  version: 1;
  date: string;
  text: string | null;
  focus: FocusReflectionEntry[];
};

export type SiteNotesRecord = {
  version: 1;
  notes: Record<string, string>;
};

export function normalizeMultiline(value: string, max: number): string | null | undefined {
  if (typeof value !== 'string' || value.length > 16384) return undefined;
  const unix = value.replace(/\r\n/g, '\n');
  if (/[\x00-\x09\x0B-\x1F\x7F]/.test(unix)) return undefined;
  const collapsed = unix.replace(/\n(?:[ ]*\n)+/g, '\n\n').trim();
  if (!collapsed.length) return null;
  if (collapsed.length > max) return undefined;
  return collapsed;
}

export function normalizeSingleLine(value: string, max: number): string | null | undefined {
  if (typeof value !== 'string' || value.length > 16384) return undefined;
  if (/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(value)) return undefined;
  const collapsed = value.replace(/[\r\n\t]+/g, ' ').trim();
  if (!collapsed.length) return null;
  if (collapsed.length > max) return undefined;
  return collapsed;
}
