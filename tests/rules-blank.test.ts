import { describe, expect, it } from 'vitest';
import { getRules, saveRules } from '../lib/domain/rules';

describe('a fabricated empty threshold', () => {
  it('is refused, not read as zero', async () => {
    for (const lateGraceMinutes of ['   ', false, [], null]) expect((await saveRules('BLANK', { lateGraceMinutes })).ok).toBe(false);
    expect((await getRules('BLANK')).lateGraceMinutes).toBe(10);
    expect((await saveRules('BLANK', { lateGraceMinutes: '0' })).ok).toBe(true);
  });
});
