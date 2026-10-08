import { describe, expect, test } from 'bun:test';
import { computeState, parseSettings, DEFAULT_SETTINGS } from '../../src/server/modules/subscription/subscription.status';

const DAY = 86400;
const now = 1_800_000_000;
const base = { ...DEFAULT_SETTINGS, plan: 'basic', periodEnd: now + 3 * DAY, graceDays: 7 };

describe('computeState', () => {
  test('unmanaged (no period_end) is active', () => {
    expect(computeState(DEFAULT_SETTINGS, now).status).toBe('active');
  });
  test('unmanaged + manual suspend is suspended', () => {
    expect(computeState({ ...DEFAULT_SETTINGS, manualOverride: 'suspended' }, now).status).toBe('suspended');
  });
  test('before period_end is active with daysLeft', () => {
    const s = computeState(base, now);
    expect(s.status).toBe('active');
    expect(s.daysLeft).toBe(3);
  });
  test('within grace is read_only', () => {
    expect(computeState({ ...base, periodEnd: now - DAY }, now).status).toBe('read_only');
  });
  test('after grace is suspended', () => {
    expect(computeState({ ...base, periodEnd: now - 8 * DAY }, now).status).toBe('suspended');
  });
  test('exact boundaries', () => {
    expect(computeState({ ...base, periodEnd: now }, now).status).toBe('read_only');
    expect(computeState({ ...base, periodEnd: now - 7 * DAY }, now).status).toBe('suspended');
  });
  test('manual override wins over paid period', () => {
    expect(computeState({ ...base, manualOverride: 'suspended' }, now).status).toBe('suspended');
  });
});

describe('parseSettings', () => {
  test('empty rows → defaults', () => {
    expect(parseSettings([])).toEqual(DEFAULT_SETTINGS);
  });
  test('parses values and ignores garbage', () => {
    const s = parseSettings([
      { key: 'plan', value: 'pro' },
      { key: 'period_end', value: String(now) },
      { key: 'grace_days', value: 'abc' },
      { key: 'manual_override', value: 'weird' },
    ]);
    expect(s).toEqual({ ...DEFAULT_SETTINGS, plan: 'pro', periodEnd: now });
  });
});
