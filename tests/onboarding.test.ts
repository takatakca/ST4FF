import { beforeEach, describe, expect, it, vi } from 'vitest';
import { confirmSafety, managerMark, onboardingOf, progress, startOnboarding } from '../lib/domain/onboarding';
import { weekRows } from '../lib/domain/report';
import * as staff from '../lib/domain/staff';

describe('onboarding and weekly report', () => {
  beforeEach(() => vi.spyOn(staff, 'employees').mockResolvedValue({ ok: true, list: [{ id: 'ANA', name: 'Ana', role: 'Employee', wageCents: null }] }));

  it('opens once, marks only known items, and keeps ticks that cross', async () => {
    expect(await startOnboarding('ON1', 'ZED')).toMatchObject({ ok: false });
    expect(await startOnboarding('ON1', 'ANA')).toEqual({ ok: true });
    expect(await startOnboarding('ON1', 'ANA')).toMatchObject({ ok: false });
    await Promise.all([managerMark('ON1', 'ANA', 'step', 'tour', '1'), managerMark('ON1', 'ANA', 'doc', 'tax', 'received'), confirmSafety('ON1', 'ANA', 'exits')]);
    expect(await managerMark('ON1', 'ANA', 'doc', 'passport', 'asked')).toMatchObject({ ok: false });
    expect(await managerMark('OTHER', 'ANA', 'step', 'tour', '1')).toMatchObject({ ok: false });
    expect(await confirmSafety('ON1', 'BEN', 'exits')).toMatchObject({ ok: false });
    expect(progress((await onboardingOf('ON1', 'ANA'))!)).toEqual({ done: 3, total: 14 });
  });

  it('adds up a week without inventing anything', () => {
    const week = { from: '2026-12-14', to: '2026-12-20' };
    const at = (h: string) => Date.parse(`2026-12-15T${h}:00-05:00`);
    const rows = weekRows(week, [{ id: 's', employeeId: 'ANA', date: '2026-12-15', start: '09:00', end: '17:00' }],
      [{ id: 'p', employeeId: 'ANA', date: '2026-12-15', in: at('09:12'), out: at('17:00'), breaks: [{ from: at('12:00'), to: at('12:30') }], history: [], auto: true }],
      [{ id: 'l', employeeId: 'BEN', from: '2026-12-19', to: '2026-12-24' }]);
    expect(rows).toEqual([{ employeeId: 'ANA', planned: 8, shifts: 1, punched: 7.3, punches: 1, late: 1, auto: 1, off: 0 }, { employeeId: 'BEN', planned: 0, shifts: 0, punched: 0, punches: 0, late: 0, auto: 0, off: 2 }].map((r) => expect.objectContaining({ ...r, punched: expect.closeTo(r.punched, 1) })));
  });
});
