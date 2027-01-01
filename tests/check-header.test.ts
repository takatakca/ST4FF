import { describe, expect, it } from 'vitest';
import { readCheck } from '../lib/domain/check-header';

const req = (v?: string) => new Request('http://local/x', v === undefined ? undefined : { headers: { 'x-check': v } });

describe('the values of a check', () => {
  it('are read from the header, texts only', () => {
    expect(readCheck(req(encodeURIComponent(JSON.stringify({ in: '08:00' }))))).toEqual({ in: '08:00' });
    expect([readCheck(req()), readCheck(req('%')), readCheck(req(encodeURIComponent('{"in":[1]}')))]).toEqual([null, null, null]);
  });
});
