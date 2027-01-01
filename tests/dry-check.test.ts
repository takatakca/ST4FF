import { describe, expect, it } from 'vitest';
import { getStore } from '@/lib/core/store';
import { correct, PUNCHES } from '@/lib/domain/timeclock';

describe('asking before sending', () => {
  it('gives the refusal of the send and writes nothing', async () => {
    const now = Date.parse('2027-01-01T17:00:00Z');
    const ask = (input: Record<string, string>) => correct('DRYMERCHANT01', 'Gérant', { employeeId: 'EMPLOYEE00003', date: '2027-01-01', ...input }, now, true);
    expect(await ask({ in: '23:00' })).toMatchObject({ ok: false, error: 'A punch cannot be in the future.' });
    expect(await ask({ in: '08:00', out: '09:00', breakFrom: '10:00', breakTo: '10:15' })).toMatchObject({ ok: false, error: 'The break must be inside the punch.' });
    expect((await ask({ in: '08:00', out: '09:00' })).ok).toBe(true);
    expect(await getStore().list(PUNCHES, { merchantId: 'DRYMERCHANT01' })).toHaveLength(0);
  });
});
