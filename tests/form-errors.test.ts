import { describe, expect, it } from 'vitest';
import { say } from '../lib/domain/errors';
import { saveRules } from '../lib/domain/rules';

describe('words typed where a number is expected', () => {
  it('a rule sent as null is refused, not saved as 0', async () => {
    const r = await saveRules('FORMS1', { lateGraceMinutes: null });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(say('en', r.error)).toBe('Late grace (min): 0 to 120.');
  });
});
