import { describe, expect, test } from 'bun:test';
import { addMonths } from '../../owner-panel/src/tenants';
import { endOfDayWita, witaDate } from '../../owner-panel/src/env';

const sec = (iso: string) => Math.floor(Date.parse(iso) / 1000);

describe('addMonths', () => {
  test('adds calendar months', () => {
    expect(addMonths(sec('2026-01-15T10:00:00Z'), 1)).toBe(sec('2026-02-15T10:00:00Z'));
    expect(addMonths(sec('2026-11-15T10:00:00Z'), 3)).toBe(sec('2027-02-15T10:00:00Z'));
  });
  test('clamps to last day of shorter month', () => {
    expect(addMonths(sec('2026-01-31T10:00:00Z'), 1)).toBe(sec('2026-02-28T10:00:00Z'));
    expect(addMonths(sec('2028-01-31T10:00:00Z'), 1)).toBe(sec('2028-02-29T10:00:00Z'));
  });
});

describe('WITA dates', () => {
  test('endOfDayWita is 23:59:59 +08:00', () => {
    expect(endOfDayWita('2026-10-08')).toBe(sec('2026-10-08T15:59:59Z'));
  });
  test('rejects bad input', () => {
    expect(endOfDayWita('08-10-2026')).toBeNull();
    expect(endOfDayWita('2026-13-40')).toBeNull();
  });
  test('witaDate rolls over at 16:00 UTC', () => {
    expect(witaDate(sec('2026-10-08T15:59:59Z'))).toBe('2026-10-08');
    expect(witaDate(sec('2026-10-08T16:00:00Z'))).toBe('2026-10-09');
  });
});
