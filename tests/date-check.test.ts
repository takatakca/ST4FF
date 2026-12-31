import { describe, expect, it } from 'vitest';
import { oddDate } from '../lib/domain/date-check';

describe('dates worth a warning', () => {
  it('flags a mistyped year, not an ordinary date', () => {
    const now = Date.parse('2026-12-31T17:00:00Z');
    expect(oddDate('0202-01-05', now)).toBe('past');
    expect(oddDate('9999-01-05', now)).toBe('far');
    expect(oddDate('2027-06-01', now)).toBeNull();
    expect(oddDate('2026-12-20', now)).toBeNull();
  });
});
