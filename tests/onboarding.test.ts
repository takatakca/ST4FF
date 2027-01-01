import { beforeEach, describe, expect, it, vi } from 'vitest';
import { confirmSafety, managerMark, onboardingOf, progress, startOnboarding } from '../lib/domain/onboarding';
import { costOf, weekRows } from '../lib/domain/report';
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

  it('adds up a week without deducting or inventing anything', () => {
    const week = { from: '2026-12-14', to: '2026-12-20' };
    const at = (d: string, h: string) => Date.parse(`${d}T${h}:00-05:00`);
    const shift = (id: string, employeeId: string, date: string) => ({ id, employeeId, date, start: '09:00', end: '17:00' });
    const planned = [shift('s1', 'ANA', '2026-12-15'), shift('s2', 'ANA', '2026-12-16'), shift('s3', 'BEN', '2026-12-16')];
    const punch = { id: 'p', employeeId: 'ANA', date: '2026-12-15', in: at('2026-12-15', '09:12'), out: at('2026-12-15', '17:00'), breaks: [{ from: at('2026-12-15', '12:00'), to: at('2026-12-15', '12:30') }], history: [] };
    const leave = [{ id: 'l', employeeId: 'BEN', from: '2026-12-16', to: '2026-12-17' }];
    const rows = weekRows(week, planned, [punch], leave, at('2026-12-18', '12:00'));
    const ana = rows.find((r) => r.employeeId === 'ANA')!;
    expect([ana.planned, Math.round(ana.punched * 10) / 10, ana.breaks, ana.late, ana.absent]).toEqual([16, 7.8, 0.5, [{ date: '2026-12-15', minutes: 12 }], ['2026-12-16']]);
    expect(rows.find((r) => r.employeeId === 'BEN')).toMatchObject({ absent: [], off: ['2026-12-16', '2026-12-17'] });
    expect(weekRows(week, planned, [], [], at('2026-12-18', '12:00')).every((r) => r.absent.length === 0)).toBe(true);
    expect(costOf(rows, new Map([['ANA', 2000]]), 'planned')).toEqual({ cents: 32000, missing: 1 });
  });
});
