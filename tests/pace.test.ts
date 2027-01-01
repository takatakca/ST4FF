import { describe, expect, it } from 'vitest';
import { GAP_MS, pace } from '../lib/domain/pace';

describe('spacing Clover reads', () => {
  it('keeps one queue per merchant, under Clover’s rate', async () => {
    const t = Date.now();
    const [a, b, c, other] = await Promise.all([pace('P1', t), pace('P1', t), pace('P1', t), pace('P2', t)]);
    expect([a - t, b - t, c - t, other - t]).toEqual([0, GAP_MS, 2 * GAP_MS, 0]);
    expect(1000 / GAP_MS).toBeLessThan(16);
  });
});
