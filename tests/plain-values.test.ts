import { describe, expect, it } from 'vitest';
import { unreadable } from '../lib/domain/plain-values';

describe('a value that is not a text', () => {
  it('refuses lists, objects and true; keeps texts, numbers and what is absent', () => {
    for (const v of [['a'], { a: 1 }, true, false, [{}]]) expect(unreadable({ note: v }, ['note'])).toBe(true);
    for (const v of ['x', '', 12, undefined, null]) expect(unreadable({ note: v }, ['note'])).toBe(false);
  });
});
