import type { ValuationConfig, ValuationCurrency } from './core';
import type { Period } from './period';

export const CURRENCIES = {
  INR: { code: 'INR', name: 'Indian Rupee', digits: 2 },
  USD: { code: 'USD', name: 'US Dollar', digits: 2 },
  EUR: { code: 'EUR', name: 'Euro', digits: 2 },
  JPY: { code: 'JPY', name: 'Japanese Yen', digits: 0 },
  KWD: { code: 'KWD', name: 'Kuwaiti Dinar', digits: 3 },
} as const satisfies Record<ValuationCurrency, { code: ValuationCurrency; name: string; digits: 0 | 2 | 3 }>;

export const MAX_MAJOR_RATE = 1_000_000n;
const HOUR_MS = 3_600_000n;
const HALF_HOUR_MS = 1_800_000n;

export function parseHourlyRate(raw: string, currency: ValuationCurrency): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  // Reject signs, grouping characters, spaces, exponents, and mixed separators.
  if (!/^(?:\d+|\d*\.\d+)$/.test(trimmed)) return null;
  const digits = CURRENCIES[currency].digits;
  const [wholePart = '0', fracPart = ''] = trimmed.split('.');
  if (digits === 0 && trimmed.includes('.')) return null;
  if (fracPart.length > digits) return null;
  const paddedFrac = fracPart.padEnd(digits, '0');
  const scale = 10n ** BigInt(digits);
  const minor = BigInt(wholePart) * scale + (paddedFrac ? BigInt(paddedFrac) : 0n);
  if (minor <= 0n || minor > MAX_MAJOR_RATE * scale) return null;
  return minor.toString();
}

export function formatMinorRate(minorRate: string, currency: ValuationCurrency): string {
  const digits = CURRENCIES[currency].digits;
  const scale = 10n ** BigInt(digits);
  const minor = BigInt(minorRate);
  const whole = minor / scale;
  if (digits === 0) return whole.toString();
  const frac = (minor % scale).toString().padStart(digits, '0');
  return `${whole.toString()}.${frac}`;
}

export function valueMinorForMs(ms: number, minorRate: string): bigint {
  if (ms <= 0) return 0n;
  const numerator = BigInt(ms) * BigInt(minorRate);
  return (numerator + HALF_HOUR_MS) / HOUR_MS;
}

export function formatCurrencyAmount(minor: bigint, currency: ValuationCurrency): string {
  const digits = CURRENCIES[currency].digits;
  const scale = 10n ** BigInt(digits);
  const whole = minor / scale;
  const wholeFormatted = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  if (digits === 0) return `${currency} ${wholeFormatted}`;
  const frac = (minor % scale).toString().padStart(digits, '0');
  return `${currency} ${wholeFormatted}.${frac}`;
}

export type ValuationLine = {
  key: string;
  ms: number;
  minor: bigint;
  formatted: string;
};

export type ValuationSlip = {
  currency: ValuationCurrency;
  rateFormatted: string;
  totalMinor: bigint;
  totalFormatted: string;
  lines: ValuationLine[];
  roundingDifference: boolean;
  ongoing: boolean;
  partial: boolean;
  coverage: string;
};

export function evaluatePeriod(period: Period, config: ValuationConfig): ValuationSlip {
  const totalMinor = valueMinorForMs(period.total, config.minorRate);
  let sumLines = 0n;
  const lines: ValuationLine[] = period.sites.map(site => {
    const minor = valueMinorForMs(site.ms, config.minorRate);
    sumLines += minor;
    return {
      key: site.key,
      ms: site.ms,
      minor,
      formatted: formatCurrencyAmount(minor, config.currency),
    };
  });
  return {
    currency: config.currency,
    rateFormatted: `${formatCurrencyAmount(BigInt(config.minorRate), config.currency)}/hr`,
    totalMinor,
    totalFormatted: formatCurrencyAmount(totalMinor, config.currency),
    lines,
    roundingDifference: sumLines !== totalMinor,
    ongoing: period.ongoing,
    partial: period.partial,
    coverage: period.coverage,
  };
}
