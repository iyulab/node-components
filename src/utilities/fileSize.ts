import { Locale } from './Locale.js';

const UNITS = ['byte', 'kilobyte', 'megabyte', 'gigabyte', 'terabyte'] as const;

/**
 * A file size for people: decimal units (1 kB = 1000 bytes), at most one fraction digit, written the way the locale
 * writes it (`Intl.NumberFormat` unit style). `locale` defaults to the active `Locale`.
 */
export function formatFileSize(bytes: number, locale: string = Locale.get()): string {
  let value = Math.max(0, bytes);
  let unit = 0;
  // 999.95 kB 는 한 자리로 반올림하면 «1,000 kB» 다 — 그 자리에서 다음 단위로 올린다.
  while (value >= 999.95 && unit < UNITS.length - 1) {
    value /= 1000;
    unit++;
  }
  return new Intl.NumberFormat(locale, {
    style: 'unit', unit: UNITS[unit], unitDisplay: 'short', maximumFractionDigits: unit === 0 ? 0 : 1,
  }).format(value);
}
