import { describe, expect, it } from 'vitest';
import { missingName } from '../lib/domain/format';

describe('a name that cannot be shown', () => {
  it('is « removed » only when the list was read', () => {
    expect([missingName('fr', 'EMPLOYEE00002', true), missingName('fr', 'EMPLOYEE00002', false), missingName('en', 'EMPLOYEE00002', false)]).toEqual(['Employé retiré (#0002)', 'Employé (#0002)', 'Employee (#0002)']);
  });
});
