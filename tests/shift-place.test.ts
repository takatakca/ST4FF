import { describe, expect, it } from 'vitest';
import { NO_PLACES, placeName } from '../lib/domain/places';

describe('the location shown next to a shift', () => {
  const where = { list: [{ id: 'n', name: 'Nord', min: {} }, { id: 's', name: 'Sud', min: {} }], home: { A: 'n' } };
  it('is the shift’s own, else the person’s, else nothing', () => {
    expect(placeName(where, { employeeId: 'A' })).toBe('Nord');
    expect(placeName(where, { employeeId: 'A', locationId: 's' })).toBe('Sud');
    expect(placeName(where, { employeeId: 'B' })).toBe('');
    expect(placeName(where, { employeeId: 'B', locationId: 'gone' })).toBe('');
    expect(placeName(NO_PLACES, { employeeId: 'A', locationId: 's' })).toBe('');
  });
});
