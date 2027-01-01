import { describe, expect, it, vi } from 'vitest';
import { dueness, removeCertificate, saveCertificate, listCertificates } from '../lib/domain/certificates';
import { project } from '../lib/domain/forecast';
import * as staff from '../lib/domain/staff';

describe('projected cost and deadlines', () => {
  it('costs planned hours at straight time and names who has no wage', () => {
    const p = project([{ id: '1', employeeId: 'A', date: '2026-12-15', start: '09:00', end: '17:00' }, { id: '2', employeeId: 'B', date: '2026-12-15', start: '18:00', end: '02:00' }], new Map([['A', 2000], ['B', null]]));
    expect(p).toEqual({ hours: 16, costCents: 16000, missing: ['B'] });
  });
  it('keeps one deadline per person and kind, from a fixed list', async () => {
    vi.spyOn(staff, 'employees').mockResolvedValue({ ok: true, list: [{ id: 'A', name: 'A', role: 'Employee', wageCents: null }] });
    expect(await saveCertificate('CERT1', { employeeId: 'A', kind: 'diagnostic', expires: '2027-01-01' })).toMatchObject({ ok: false });
    expect(await saveCertificate('CERT1', { employeeId: 'Z', kind: 'hygiene', expires: '2027-01-01' })).toMatchObject({ ok: false });
    await saveCertificate('CERT1', { employeeId: 'A', kind: 'hygiene', expires: '2027-01-01' });
    await saveCertificate('CERT1', { employeeId: 'A', kind: 'hygiene', expires: '2028-01-01' });
    expect(await listCertificates('CERT1')).toEqual([{ employeeId: 'A', kind: 'hygiene', expires: '2028-01-01' }]);
    expect(await removeCertificate('OTHER', 'A', 'hygiene')).toBe(false);
    expect(await removeCertificate('CERT1', 'A', 'hygiene')).toBe(true);
    expect([dueness('2026-12-30', '2026-12-31'), dueness('2027-03-01', '2026-12-31'), dueness('2027-03-02', '2026-12-31')]).toEqual(['expired', 'soon', 'ok']);
  });
});
