import { describe, expect, it } from 'vitest';
import { plain } from '../lib/domain/format';

describe('a number typed in the settings', () => {
  it('takes the decimal mark of the language', () => {
    expect([plain('fr', 37.5), plain('en', 37.5), plain('fr', 40)]).toEqual(['37,5', '37.5', '40']);
  });
});
