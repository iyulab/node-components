import { describe, expect, it } from 'vitest';
import { formatDuration } from '../../src/utilities/format.js';

const MIN = 60_000;
describe('formatDuration', () => {
  it.each([
    [292 * MIN, 'en', '4 hours 52 minutes'],
    [292 * MIN, 'ko', '4시간 52분'],
    [60 * MIN, 'ko', '1시간'],
    [59_999, 'en', '0 minutes'],
    [-(3 * MIN), 'en', '3 minutes'],
    [(2 * 1440 + 3 * 60 + 9) * MIN, 'en', '2 days 3 hours'],
    [(2 * 1440 + 9) * MIN, 'en', '2 days'],
  ])('%d ms in %s is %s', (ms, locale, text) => {
    expect(formatDuration(ms, locale)).toBe(text);
  });
  it('shows a value that is no length of time as it came', () => {
    expect(formatDuration(NaN, 'en')).toBe('NaN');
  });
});
