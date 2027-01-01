import { describe, expect, it } from 'vitest';
import { getStore } from '@/lib/core/store';
import { checkClaim, OPEN_SHIFTS } from '@/lib/domain/open-shifts';

describe('asking for an open shift, before pressing', () => {
  it('says someone was first and writes nothing', async () => {
    const mid = 'DRYMERCHANT03';
    const shift = { id: 'dry-open-1', date: '2099-01-01', start: '09:00', end: '17:00', claimedBy: 'EMPLOYEE00002' };
    await getStore().put(OPEN_SHIFTS, shift.id, mid, shift);
    expect(await checkClaim(mid, 'EMPLOYEE00003', shift.id)).toMatchObject({ ok: false, error: 'Someone else has already asked for this shift.' });
    await getStore().put(OPEN_SHIFTS, shift.id, mid, { ...shift, claimedBy: null });
    expect((await checkClaim(mid, 'EMPLOYEE00003', shift.id)).ok).toBe(true);
    expect((await getStore().get<typeof shift>(OPEN_SHIFTS, shift.id))?.data.claimedBy).toBeNull();
  });
});
