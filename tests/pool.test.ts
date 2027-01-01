import { describe, expect, it } from 'vitest';
import { lastWeek, rememberWeek } from '../lib/domain/last-week';
import { mapLimit } from '../lib/domain/pool';

describe('parallel Clover reads', () => {
  it('keeps the order, never exceeds the limit and stops after a failure', async () => {
    let now = 0; let peak = 0;
    const read = async (n: number) => { peak = Math.max(peak, ++now); await new Promise((r) => setTimeout(r, 5 * (10 - n))); now--; return n; };
    expect(await mapLimit([1, 2, 3, 4, 5, 6, 7, 8, 9], 4, read)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(peak).toBe(4);
    const seen: number[] = [];
    await mapLimit([1, 2, 3, 4, 5, 6, 7, 8], 2, async (n) => { seen.push(n); return n; }, (r) => r === 2);
    expect(seen.length).toBeLessThan(4);
  });
  it('forgets known hours after a quarter of an hour and keeps merchants apart', () => {
    rememberWeek('A', '2026-12-28', [{ name: 'X', hours: 2 }], 2, 1000);
    expect(lastWeek('A', '2026-12-28', 2000)?.totalHours).toBe(2);
    expect(lastWeek('B', '2026-12-28', 2000)).toBeNull();
    expect(lastWeek('A', '2026-12-28', 1000 + 16 * 60_000)).toBeNull();
  });
  it('does not let a slow, older reading replace a newer one', () => {
    rememberWeek('C', '2026-12-28', [], 9, 5000);
    rememberWeek('C', '2026-12-28', [], 4, 1000);
    expect(lastWeek('C', '2026-12-28', 6000)?.totalHours).toBe(9);
  });
});
