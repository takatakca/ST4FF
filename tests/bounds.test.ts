import { describe, expect, it } from 'vitest';
import { problem, type Check } from '../lib/domain/bounds';

const code = (check: Check, values: Record<string, string>) => problem(check, values, 'v', '2027-01-01')?.code ?? null;

describe('a value the server would refuse', () => {
  it('says when a break runs past the shift, overnight too', () => {
    const check: Check = { kind: 'inside', start: 's', end: 'e', from: 'f' };
    expect([code(check, { s: '09:00', e: '17:00', f: '16:45', v: '30' }), code(check, { s: '22:00', e: '06:00', f: '02:00', v: '30' }), code(check, { s: '09:00', e: '17:00', f: '08:00', v: '30' })]).toEqual(['outside', null, 'outside']);
  });
  it('is named as the server judges it', () => {
    expect([code({ kind: 'number', min: 0, max: 500 }, { v: '17,50' }), code({ kind: 'number', min: 0, max: 500 }, { v: '501' }), code({ kind: 'number', min: 0, max: 500 }, { v: '20 $' }), code({ kind: 'number', min: 5, max: 180, int: true }, { v: '7,5' })]).toEqual([null, 'range', 'number', 'range']);
    expect([code({ kind: 'time' }, { v: '9:00' }), code({ kind: 'time' }, { v: '09:00' }), code({ kind: 'since', days: 31 }, { v: '2026-11-30' }), code({ kind: 'since', days: 31 }, { v: '2026-12-01' })]).toEqual(['time', null, 'tooOld', null]);
    expect([code({ kind: 'notBefore', other: 'a', maxDays: 120 }, { v: '2027-01-01', a: '2027-01-02' }), code({ kind: 'shiftEnd', start: 'a', maxHours: 16 }, { v: '03:00', a: '09:00' }), code({ kind: 'shiftEnd', start: 'a', maxHours: 16 }, { v: '02:00', a: '22:00' }), code({ kind: 'with', other: 'a' }, { a: '12:00' }), code({ kind: 'https', host: 'clover.com' }, { v: 'https://example.com' })]).toEqual(['before', 'hours', null, 'pair', 'https']);
  });
});
