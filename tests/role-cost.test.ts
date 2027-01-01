import { describe, expect, it } from 'vitest';
import { byRole } from '../lib/domain/role-cost';

const rows = [{ role: 'MANAGER', hours: 10, costCents: 20_000 }, { role: 'EMPLOYEE', hours: 8, costCents: 10_000 }, { role: 'EMPLOYEE', hours: 4, costCents: null }, { role: null, hours: 2, costCents: null }];

describe('labour by role', () => {
  it('is a share of the week’s sales, partial or unknown when wages are missing', () => {
    expect(byRole(rows, 100_000)).toEqual([
      { role: 'EMPLOYEE', hours: 12, costCents: 10_000, partial: true, share: 10 },
      { role: 'MANAGER', hours: 10, costCents: 20_000, partial: false, share: 20 },
      { role: '', hours: 2, costCents: null, partial: false, share: null },
    ]);
    expect(byRole(rows, null).map((r) => r.share)).toEqual([null, null, null]);
  });
});
