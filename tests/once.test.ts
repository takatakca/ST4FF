import { describe, expect, it } from 'vitest';
import { once } from '../lib/domain/once';

describe('a form sent again after a lost answer', () => {
  it('creates once for the same key and content, and retries after a refusal', async () => {
    let made = 0;
    const work = async () => ({ ok: true, n: ++made });
    const body = { once: 'abc', label: 'A' };
    const [a, b] = await Promise.all([once('M', body, work), once('M', body, work)]);
    expect([a.n, b.n, made]).toEqual([1, 1, 1]);
    await once('M', { ...body, label: 'B' }, work);
    await once('OTHER', body, work);
    await once('M', { label: 'A' }, work);
    expect(made).toBe(4);
    let tries = 0;
    const refused = async () => ({ ok: false, n: ++tries });
    await once('M', { once: 'z' }, refused); await once('M', { once: 'z' }, refused);
    expect(tries).toBe(2);
    expect((await once('M', body, work, Date.now() + 11 * 60_000)).n).toBeGreaterThan(1);
  });
});
