import { describe, expect, it, vi } from 'vitest';
import { getStore } from '../lib/core/store';
import { readAttachment } from '../lib/domain/attachments';
import { clockRules, saveClockRules } from '../lib/domain/clock-rules';
import * as staff from '../lib/domain/staff';
import { clock, closeForgotten, deviceOf, listPunches } from '../lib/domain/timeclock';

const nine = Date.parse('2026-12-15T14:00:00Z'); // 09:00 in Toronto
const min = (n: number) => n * 60_000;
const plan = (mid: string) => getStore().put(staff.PLANNED, `${mid}-s`, mid, { id: `${mid}-s`, employeeId: 'ANA', date: '2026-12-15', start: '09:00', end: '17:00' }, '2026-12-15T12:00:00.000Z');

describe('clock rules', () => {
  it('does nothing by default, then blocks only well before the shift', async () => {
    await plan('RULE1');
    expect(await saveClockRules('RULE1', { early: 'no' })).toMatchObject({ ok: false });
    expect(await saveClockRules('RULE1', { early: 'block', tolerance: '121' })).toMatchObject({ ok: false });
    await saveClockRules('RULE1', { early: 'block', tolerance: '10' });
    expect(await clock('RULE1', 'ANA', 'in', nine - min(30))).toMatchObject({ ok: false });
    expect(await clock('RULE1', 'ANA', 'in', nine - min(10))).toMatchObject({ ok: true });
    await plan('RULE2');
    expect(await clock('RULE2', 'ANA', 'in', nine - min(120))).toMatchObject({ ok: true });
    expect(await closeForgotten('RULE2', nine + min(6000))).toBe(0);
  });

  it('closes a forgotten punch at the earlier limit, flagged, and never in the future', async () => {
    await plan('RULE3');
    await saveClockRules('RULE3', { maxHours: '12', afterEnd: '30' });
    await clock('RULE3', 'ANA', 'in', nine);
    await clock('RULE3', 'ANA', 'break', nine + min(60));
    expect(await closeForgotten('RULE3', nine + min(500))).toBe(0);
    expect(await closeForgotten('RULE3', nine + min(600))).toBe(1);
    const [p] = await listPunches('RULE3');
    expect([p.out, p.auto, p.breaks[0].to]).toEqual([nine + min(510), true, nine + min(510)]);
  });

  it('accepts only a small PNG, JPEG or PDF, by its first bytes', () => {
    const pdf = `data:application/pdf;base64,${Buffer.from('%PDF-1.4 x').toString('base64')}`;
    expect(readAttachment({ name: '../é menu".exe', data: pdf })).toMatchObject({ ok: true, file: { name: '..é menu.pdf' } });
    expect(readAttachment({ data: `data:image/png;base64,${Buffer.from('<html>').toString('base64')}` })).toMatchObject({ ok: false });
    expect(readAttachment({ data: 'data:text/html;base64,AAAA' })).toMatchObject({ ok: false });
    expect(readAttachment({ data: `data:application/pdf;base64,${Buffer.concat([Buffer.from('%PDF-'), Buffer.alloc(310 * 1024)]).toString('base64')}` })).toMatchObject({ ok: false });
    expect(readAttachment(undefined)).toBeNull();
    vi.restoreAllMocks();
  });
});

describe('closing time and device', () => {
  it('closes at closing time plus the margin, the next day when the arrival is after it', async () => {
    await saveClockRules('CLOSE', { closeAt: '23:00', closeMargin: '15' });
    expect(await saveClockRules('CLOSE', { closeAt: '25:00' })).toMatchObject({ ok: false });
    await clock('CLOSE', 'ANA', 'in', nine, 'phone');
    await clock('CLOSE', 'BEN', 'in', nine + min(14.5 * 60)); // 23:30, after closing: the next day's closing
    // BEN’s arrival already ran the rule, which closed ANA.
    expect(await closeForgotten('CLOSE', nine + min(15 * 60))).toBe(0);
    const all = await listPunches('CLOSE');
    expect(all.find((p) => p.employeeId === 'ANA')).toMatchObject({ out: nine + min(14.25 * 60), auto: true, device: 'phone' });
    expect(all.find((p) => p.employeeId === 'BEN')!.out).toBeNull();
  });
  it('names a kind of device only', () => {
    expect([deviceOf('Mozilla/5.0 (iPhone; CPU) Mobile'), deviceOf('Mozilla/5.0 (Linux; Android 13; SM-X700)'), deviceOf('Mozilla/5.0 (X11; Linux x86_64)'), deviceOf(null)]).toEqual(['phone', 'tablet', 'computer', undefined]);
  });
});

describe('emptying a rule on the screen', () => {
  it('turns it off when the form is saved, and keeps it for a partial call', async () => {
    await saveClockRules('EMPTY', { closeAt: '23:00', maxHours: '12', afterEnd: '30', tolerance: '5' });
    await saveClockRules('EMPTY', { tolerance: '8' });
    expect(await clockRules('EMPTY')).toMatchObject({ closeAt: '23:00', maxHours: 12, afterEnd: 30, tolerance: 8 });
    await saveClockRules('EMPTY', { early: 'off', whole: 1 });
    expect(await clockRules('EMPTY')).toMatchObject({ closeAt: '', maxHours: 0, afterEnd: 0, tolerance: 8 });
  });
});
