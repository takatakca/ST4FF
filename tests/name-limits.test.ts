import { describe, expect, it } from 'vitest';
import { keptAs } from '../lib/domain/field-limits';

describe('a name too long', () => {
  it('is counted as the server counts it', () => {
    expect(keptAs({ max: 5, how: 'refused', tidy: true }, 'ab    cd')).toBeNull();
    expect(keptAs({ max: 5, how: 'refused', tidy: true }, 'abcdefgh')?.over).toBe(3);
  });
});
