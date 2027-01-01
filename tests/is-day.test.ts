import { describe, expect, it } from 'vitest';
import { isDay } from '../lib/domain/is-day';

describe('a day sent by a request', () => {
  it('exists in the calendar, or is refused', () => {
    expect(isDay('2027-02-28')).toBe(true);
    for (const v of ['2027-02-30', '2027-13-01', '', 'abc', 20270101, null, undefined, ['2027-01-01']]) expect(isDay(v)).toBe(false);
  });
});
