import { describe, expect, it } from 'vitest';
import { matches, param } from '../lib/domain/search';

describe('search on the screen lists', () => {
  it('ignores accents and capitals and wants every word', () => {
    expect(matches('eleonore GER', 'Maximilienne-Éléonore', 'Gérant')).toBe(true);
    expect(matches('eleonore cuisine', 'Éléonore', 'Gérant')).toBe(false);
    expect(matches('', 'anything')).toBe(true);
  });
  it('reads one bounded value from the address', () => {
    expect(param({ q: ['  a ', 'b'] }, 'q')).toBe('a');
    expect(param(undefined, 'q')).toBe('');
    expect(param({ q: 'x'.repeat(200) }, 'q')).toHaveLength(60);
  });
});
