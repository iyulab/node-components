import { describe, it, expect, afterEach } from 'vitest';
import { Locale } from '../../src/utilities/Locale.js';
import { formatMonthText, parseMonth } from '../../src/utilities/format.js';

afterEach(() => Locale.set('en'));

const ref = new Date(2026, 5, 15);

describe('parseMonth', () => {
  it('reads ISO, compact and other separators', () => {
    expect(parseMonth('2026-12', { referenceDate: ref })).toBe('2026-12');
    expect(parseMonth('2026/3', { referenceDate: ref })).toBe('2026-03');
    expect(parseMonth('2026.03', { referenceDate: ref })).toBe('2026-03');
    expect(parseMonth('202612', { referenceDate: ref })).toBe('2026-12');
  });

  it('reads the year and month in either order, with words around them', () => {
    expect(parseMonth('2026년 12월', { locale: 'ko', referenceDate: ref })).toBe('2026-12');
    expect(parseMonth('12/2026', { referenceDate: ref })).toBe('2026-12');
    expect(parseMonth('2026年12月', { locale: 'ja', referenceDate: ref })).toBe('2026-12');
  });

  it('reads month names of the locale, long or short, with a year', () => {
    expect(parseMonth('December 2026', { locale: 'en', referenceDate: ref })).toBe('2026-12');
    expect(parseMonth('dec 2026', { locale: 'en', referenceDate: ref })).toBe('2026-12');
    expect(parseMonth('mars 2027', { locale: 'fr', referenceDate: ref })).toBe('2027-03');
  });

  it('a month alone is in the reference year', () => {
    expect(parseMonth('3', { referenceDate: ref })).toBe('2026-03');
    expect(parseMonth('12월', { locale: 'ko', referenceDate: ref })).toBe('2026-12');
    expect(parseMonth('May', { locale: 'en', referenceDate: ref })).toBe('2026-05');
  });

  it('refuses what is not a month', () => {
    for (const text of ['', '2026', '2026-13', '2026-00', '2026-12-01', '12345', 'soon', 'December 26', '1 2 3']) {
      expect(parseMonth(text, { locale: 'en', referenceDate: ref }), text).toBeNull();
    }
  });

  it('reads the locale\'s digits', () => {
    expect(parseMonth('٢٠٢٦-١٢', { locale: 'ar-EG', referenceDate: ref })).toBe('2026-12');
  });
});

describe('formatMonthText', () => {
  it('iso writes YYYY-MM in every language', () => {
    Locale.set('ko');
    expect(formatMonthText('2026-12')).toBe('2026-12');
  });

  it('locale writes the month and year of the locale', () => {
    expect(formatMonthText('2026-12', 'locale', 'ko')).toBe('2026년 12월');
    expect(formatMonthText('2026-12', 'locale', 'en')).toBe('December 2026');
  });

  it('what locale writes, parseMonth reads back', () => {
    for (const locale of ['ko', 'en', 'ja', 'de', 'fr', 'zh-CN']) {
      expect(parseMonth(formatMonthText('2026-04', 'locale', locale), { locale }), locale).toBe('2026-04');
    }
  });
});
