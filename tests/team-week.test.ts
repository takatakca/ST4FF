import { describe, expect, it } from 'vitest';
import { shortNames } from '../lib/domain/team-week';
import { weekOf } from '../lib/domain/staff';

describe('team screen names', () => {
  it('stays short and never shows two people under the same name', () => {
    const names = shortNames([{ id: 'a', name: 'Camille Tremblay' }, { id: 'b', name: 'Camille Turcotte' }, { id: 'c', name: 'Camille Nguyen' }, { id: 'd', name: 'Alex Roy' }]);
    expect([...names.values()]).toEqual(['Camille Tremblay', 'Camille Turcotte', 'Camille N.', 'Alex']);
  });
  it('keeps the week across the new year and a 53-week year', () => {
    expect(weekOf('2027-01-01')).toEqual({ from: '2026-12-28', to: '2027-01-03' });
    expect(weekOf('2026-12-31', 1)).toEqual({ from: '2027-01-04', to: '2027-01-10' });
    expect(weekOf('2027-01-04', -1)).toEqual({ from: '2026-12-28', to: '2027-01-03' });
  });
});
