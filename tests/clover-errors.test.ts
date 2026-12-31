import { describe, expect, it } from 'vitest';
import { say } from '../lib/domain/errors';

describe('Clover errors on screen', () => {
  it('never shows the technical answer, in either language', () => {
    const raw = ['Clover HTTP 500: {"requestId":"x"}', 'Clover HTTP 401: {}', 'Clover network error: fetch failed', 'Could not read shifts for Alex: Clover HTTP 429: {}', 'Clover refused the token.'];
    for (const lang of ['fr', 'en'] as const) for (const m of raw) expect(say(lang, m)).not.toMatch(/HTTP|requestId|fetch|[{}]/);
    expect(say('fr', raw[3])).toContain('Quarts de Alex');
  });
});
