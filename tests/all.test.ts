import { describe, expect, it } from 'vitest';
import { listAll, PAGE } from '../lib/domain/all';
import { getStore } from '../lib/core/store';

describe('reading past one page of the store', () => {
  it('returns every document once, even with equal instants at the page edge', async () => {
    const base = Date.parse('2026-12-01T00:00:00Z');
    for (let i = 0; i < PAGE + 25; i++) await getStore().put('pages', `p${i}`, 'M1', { i }, new Date(base + Math.floor(i / 3) * 1000).toISOString());
    const all = await listAll<{ i: number }>('pages', { merchantId: 'M1' });
    expect(all).toHaveLength(PAGE + 25);
    expect(new Set(all.map((d) => d.id)).size).toBe(PAGE + 25);
  }, 120_000);
});
