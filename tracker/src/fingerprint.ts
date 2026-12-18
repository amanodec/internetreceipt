import { total } from './core';
import type { Period } from './period';

export const FINGERPRINT_MIN_MS = 1_800_000; // 30 minutes
export const FINGERPRINT_MIN_DAYS = 3;

export type FingerprintVector = {
  version: 1;
  densityBin: 0 | 1 | 2 | 3; // <30, 30-<90, 90-<180, >=180 mean min/positive date
  curveBin: 0 | 1 | 2 | 3; // <25%, 25-<50%, 50-<75%, >=75% largest site share
  whorlBin: 0 | 1 | 2; // <40%, 40-<65%, >=65% largest 6h block share
  branchBin: 0 | 1 | 2; // <4, 4-<10, >=10 visits per recorded hour
};

export function fingerprintEligibility(period: Period): string | null {
  if (period.kind !== 'week') return 'Fingerprints are created from a weekly receipt.';
  if (period.ongoing) return 'Wait until this Monday–Sunday week finishes to make a fingerprint.';
  const missing: string[] = [];
  if (period.activeDates < FINGERPRINT_MIN_DAYS) missing.push('3 active dates');
  if (period.total < FINGERPRINT_MIN_MS) missing.push('30 min of recorded browsing');
  if (!missing.length) return null;
  return `A fingerprint needs a finished week with ${missing.join(' and ')}.`;
}

export function quantizeFingerprint(period: Period): FingerprintVector | null {
  if (fingerprintEligibility(period) || !period.sites.length || !period.activeDates || !period.total) return null;

  const meanMinutes = period.total / 60_000 / period.activeDates;
  const densityBin: FingerprintVector['densityBin'] =
    meanMinutes < 30 ? 0 : meanMinutes < 90 ? 1 : meanMinutes < 180 ? 2 : 3;

  const topShare = period.sites[0]!.ms / period.total;
  const curveBin: FingerprintVector['curveBin'] =
    topShare < 0.25 ? 0 : topShare < 0.5 ? 1 : topShare < 0.75 ? 2 : 3;

  // Pool across days by 6-hour reporting clock blocks, then discard which block won.
  const blocks = [0, 0, 0, 0];
  for (const day of period.days) {
    if (total(day) <= 0) continue;
    for (let b = 0; b < 4; b++) {
      for (let q = b * 24; q < (b + 1) * 24; q++) {
        blocks[b]! += day.buckets[q] ?? 0;
      }
    }
  }
  const blockShare = Math.max(...blocks) / period.total;
  const whorlBin: FingerprintVector['whorlBin'] =
    blockShare < 0.4 ? 0 : blockShare < 0.65 ? 1 : 2;

  const visitsPerHour = period.visits / (period.total / 3_600_000);
  const branchBin: FingerprintVector['branchBin'] =
    visitsPerHour < 4 ? 0 : visitsPerHour < 10 ? 1 : 2;

  return { version: 1, densityBin, curveBin, whorlBin, branchBin };
}

export const FINGERPRINT_LABELS = {
  density: ['Under 30m / active day', '30–89m / active day', '90–179m / active day', '180m+ / active day'],
  curve: ['Top site under 25%', 'Top site 25–49%', 'Top site 50–74%', 'Top site 75%+'],
  whorl: ['Peak 6h block under 40%', 'Peak 6h block 40–64%', 'Peak 6h block 65%+'],
  branch: ['Under 4 visits / hour', '4–9 visits / hour', '10+ visits / hour'],
} as const;
