// Pure subscription rules — no DB imports. Shared by the tenant app and the owner panel.

export type SubscriptionStatus = 'active' | 'read_only' | 'suspended';

export interface SubscriptionSettings {
  plan: string;
  /** Unix seconds. null = not managed yet → always active. */
  periodEnd: number | null;
  graceDays: number;
  manualOverride: '' | 'suspended';
  suspendedReason: string | null;
}

export interface SubscriptionState extends SubscriptionSettings {
  status: SubscriptionStatus;
  graceEndsAt: number | null;
  /** Days until periodEnd (negative once passed), null if unmanaged. */
  daysLeft: number | null;
}

export const DAY = 86400;
const DEFAULT_GRACE_DAYS = 7;

export const DEFAULT_SETTINGS: SubscriptionSettings = {
  plan: 'unmanaged',
  periodEnd: null,
  graceDays: DEFAULT_GRACE_DAYS,
  manualOverride: '',
  suspendedReason: null,
};

export function parseSettings(rows: { key: string; value: string }[]): SubscriptionSettings {
  const map = new Map(rows.map((r) => [r.key, r.value]));
  const periodEnd = Number(map.get('period_end'));
  const graceDays = Number(map.get('grace_days'));
  return {
    plan: map.get('plan') || DEFAULT_SETTINGS.plan,
    periodEnd: map.get('period_end') && Number.isFinite(periodEnd) ? periodEnd : null,
    graceDays: Number.isInteger(graceDays) && graceDays >= 0 ? graceDays : DEFAULT_GRACE_DAYS,
    manualOverride: map.get('manual_override') === 'suspended' ? 'suspended' : '',
    suspendedReason: map.get('suspended_reason') || null,
  };
}

export function computeState(s: SubscriptionSettings, nowSec: number): SubscriptionState {
  if (s.periodEnd === null) {
    return {
      ...s,
      status: s.manualOverride === 'suspended' ? 'suspended' : 'active',
      graceEndsAt: null,
      daysLeft: null,
    };
  }

  const graceEndsAt = s.periodEnd + s.graceDays * DAY;
  let status: SubscriptionStatus;
  if (s.manualOverride === 'suspended') status = 'suspended';
  else if (nowSec < s.periodEnd) status = 'active';
  else if (nowSec < graceEndsAt) status = 'read_only';
  else status = 'suspended';

  return {
    ...s,
    status,
    graceEndsAt,
    daysLeft: Math.ceil((s.periodEnd - nowSec) / DAY),
  };
}
