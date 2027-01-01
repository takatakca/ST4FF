import { describe, expect, it } from 'vitest';
import { weekOffset } from '../lib/domain/week-offset';

describe('the week a request is about', () => {
  it('is a whole number; anything else is refused rather than read as this week', () => {
    for (const v of [{ a: 1 }, true, [], 'abc', '', null, undefined, 0.5, NaN]) expect(weekOffset(v)).toBeNull();
    expect([weekOffset(0), weekOffset(-4), weekOffset('12')]).toEqual([0, -4, 12]);
  });
});
