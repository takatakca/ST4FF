import { describe, expect, it } from 'vitest';
import { addPosition, positionRefusal, positions } from '@/lib/domain/positions';
import { addLocation, checkLocation, listLocations } from '@/lib/domain/locations';

describe('a name already taken, asked before sending', () => {
  it('gives the refusal of the send and writes nothing', async () => {
    const mid = 'DRYMERCHANT02';
    await addPosition(mid, 'Plongeur'); await addLocation(mid, 'Salle');
    expect(await positionRefusal(mid, '  plongeur ')).toBe('This position already exists.');
    expect(await positionRefusal(mid, 'Cuisinier')).toBeNull();
    expect(await checkLocation(mid, 'SALLE')).toMatchObject({ ok: false, error: 'This location already exists.' });
    expect((await checkLocation(mid, 'Terrasse')).ok).toBe(true);
    expect([(await positions(mid)).list.length, (await listLocations(mid)).length]).toEqual([1, 1]);
  });
});
