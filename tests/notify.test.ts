import { describe, expect, it } from 'vitest';
import { claimNew } from '../lib/domain/notify';
import { saveRules, getRules } from '../lib/domain/rules';
import type { Alert } from '../lib/domain/staff';

const a = (kind: Alert['kind'], employeeId: string): Alert => ({ kind, employeeId, name: 'Alex', date: '2026-12-31', minutes: 30 });

describe('alert reporting', () => {
  it('is off by default and accepts only 0 or 1', async () => {
    expect((await getRules('NOTIFYAAAAAAA')).notify).toBe(0);
    expect((await saveRules('NOTIFYAAAAAAA', { notify: '0.5' })).ok).toBe(false);
    expect((await saveRules('NOTIFYAAAAAAA', { notify: '1' })).ok).toBe(true);
  });
  it('counts each alert once and carries no name', async () => {
    const first = await claimNew('NOTIFYBBBBBBB', [a('late', 'E1'), a('open', 'E2')]);
    expect(first).toEqual({ open: 1, late: 1, break: 0, total: 2 });
    expect((await claimNew('NOTIFYBBBBBBB', [a('late', 'E1')])).total).toBe(0);
  });
});
