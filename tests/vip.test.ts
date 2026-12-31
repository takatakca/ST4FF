import { beforeEach, describe, expect, it } from 'vitest';
import { csv, csvCell, DEFAULT_RULES, getRules, saveRules, splitWeek } from '../lib/domain/rules';
import { listMessages, postMessage, removeMessage, sweepMessages } from '../lib/domain/messages';

const mid = () => `VIP${Math.random().toString(36).slice(2, 12).toUpperCase()}`;

describe('overtime split', () => {
  it('pays time and a half above 40 hours', () => {
    expect(splitWeek(44, 2000, DEFAULT_RULES)).toEqual({ regularHours: 40, overtimeHours: 4, payCents: 92_000 });
  });
  it('has no overtime at exactly 40 hours and no pay without a wage', () => {
    expect(splitWeek(40, null, DEFAULT_RULES)).toEqual({ regularHours: 40, overtimeHours: 0, payCents: null });
  });
});

describe('rules', () => {
  it('keeps defaults, saves valid values, refuses out of range', async () => {
    const m = mid();
    expect(await getRules(m)).toEqual(DEFAULT_RULES);
    expect((await saveRules(m, { weekHours: 37.5 })).ok).toBe(true);
    expect((await getRules(m)).weekHours).toBe(37.5);
    expect((await saveRules(m, { multiplier: 9 })).ok).toBe(false);
  });
});

describe('payroll CSV', () => {
  it('neutralises formulas and quotes separators', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');
    expect(csv([['a,b', 1]])).toBe('"a,b",1\r\n');
  });
});

describe('team messages', () => {
  let m: string;
  beforeEach(() => { m = mid(); });
  it('posts, lists, and only the owner merchant removes', async () => {
    const r = await postMessage(m, 'Alex', '  Réunion 16 h  ');
    expect(r.ok && r.message.text).toBe('Réunion 16 h');
    const id = (await listMessages(m))[0].id;
    expect(await removeMessage(mid(), id)).toBe(false);
    expect(await removeMessage(m, id)).toBe(true);
  });
  it('refuses empty or long text and drops old messages', async () => {
    expect((await postMessage(m, 'A', ' ')).ok).toBe(false);
    expect((await postMessage(m, 'A', 'x'.repeat(501))).ok).toBe(false);
    await postMessage(m, 'A', 'ancien');
    expect(await sweepMessages(Date.now() + 91 * 86400_000)).toBeGreaterThan(0);
    expect(await listMessages(m)).toEqual([]);
  });
});
