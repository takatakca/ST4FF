import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getStore } from '../lib/core/store';
import { localDate } from '../lib/core/time';
import * as staff from '../lib/domain/staff';
import { answerSwap, askSwap, decideSwap } from '../lib/domain/swaps';
import { applyTemplate, saveTemplate } from '../lib/domain/templates';

const MID = 'SWAPS1';
const person = (id: string) => ({ id, name: id, role: 'Employee', wageCents: null });
const next = staff.weekOf(localDate(), 1).from;
const plan = (id: string, employeeId: string, start = '09:00', end = '17:00') => getStore().put(staff.PLANNED, id, MID, { id, employeeId, date: next, start, end }, `${next}T12:00:00.000Z`);
const who = async (id: string) => (await getStore().get<staff.Planned>(staff.PLANNED, id))!.data.employeeId;

describe('shift swaps and week templates', () => {
  beforeEach(() => vi.spyOn(staff, 'employees').mockResolvedValue({ ok: true, list: [person('ANA'), person('BEN'), person('CAT')] }));

  it('changes the schedule only after the colleague accepts and a manager approves', async () => {
    await plan('s1', 'ANA');
    expect(await askSwap(MID, 'BEN', { shiftId: 's1', to: 'CAT' })).toMatchObject({ ok: false, error: 'This shift is not yours.' });
    const asked = await askSwap(MID, 'ANA', { shiftId: 's1', to: 'BEN' });
    if (!asked.ok) throw new Error(asked.error);
    expect(await askSwap(MID, 'ANA', { shiftId: 's1', to: 'CAT' })).toMatchObject({ ok: false });
    expect(await decideSwap(MID, asked.swap.id, true)).toMatchObject({ ok: false, error: 'The colleague has not accepted yet.' });
    expect(await answerSwap(MID, 'CAT', asked.swap.id, 'accept')).toMatchObject({ ok: false });
    expect(await answerSwap(MID, 'BEN', asked.swap.id, 'accept')).toMatchObject({ ok: true });
    expect(await who('s1')).toBe('ANA');
    expect(await decideSwap('OTHER1', asked.swap.id, true)).toMatchObject({ ok: false });
    expect(await decideSwap(MID, asked.swap.id, true)).toMatchObject({ ok: true });
    expect(await who('s1')).toBe('BEN');
    expect(await decideSwap(MID, asked.swap.id, true)).toMatchObject({ ok: false });
  });

  it('refuses a swap that would overlap the colleague’s own shift', async () => {
    await plan('s2', 'CAT', '10:00', '14:00'); await plan('s3', 'ANA', '12:00', '20:00');
    const asked = await askSwap(MID, 'ANA', { shiftId: 's3', to: 'CAT' });
    if (!asked.ok) throw new Error(asked.error);
    await answerSwap(MID, 'CAT', asked.swap.id, 'accept');
    expect(await decideSwap(MID, asked.swap.id, true)).toMatchObject({ ok: false, error: 'The colleague already has a shift at that time.' });
    expect(await who('s3')).toBe('ANA');
  });

  it('keeps a week as a template and applies it without doubling, leaving former employees out', async () => {
    const saved = await saveTemplate(MID, 'Semaine type', next);
    if (!saved.ok) throw new Error(saved.error);
    const later = staff.weekOf(localDate(), 3).from;
    vi.spyOn(staff, 'employees').mockResolvedValue({ ok: true, list: [person('ANA'), person('BEN')] });
    const first = await applyTemplate(MID, saved.template.id, later);
    expect(first).toMatchObject({ ok: true, added: 2, gone: 1 });
    expect(await applyTemplate(MID, saved.template.id, later)).toMatchObject({ ok: true, added: 0, skipped: 2 });
    expect(await applyTemplate('OTHER1', saved.template.id, later)).toMatchObject({ ok: false });
  });
});
