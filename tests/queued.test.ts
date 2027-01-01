import { describe, expect, it } from 'vitest';
import { addLocation, listLocations } from '../lib/domain/locations';
import { claimShift, listOpenShifts, publishShift } from '../lib/domain/open-shifts';

describe('two people at the same moment', () => {
  it('gives an open shift to one only, and keeps both new locations', async () => {
    const made = await publishShift('Q1', { date: '2099-01-05', start: '10:00', end: '14:00' });
    if (!made.ok) throw new Error(made.error);
    const both = await Promise.all([claimShift('Q1', 'ANA', made.shift.id, true), claimShift('Q1', 'BEN', made.shift.id, true)]);
    expect(both.map((r) => r.ok)).toEqual([true, false]);
    expect((await listOpenShifts('Q1'))[0].claimedBy).toBe('ANA');
    await Promise.all([addLocation('Q1', 'Nord'), addLocation('Q1', 'Sud')]);
    expect((await listLocations('Q1')).map((l) => l.name)).toEqual(['Nord', 'Sud']);
  });
});
