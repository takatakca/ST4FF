import { describe, expect, it } from 'vitest';
import { plannedLength } from '../lib/domain/staff';
import { wallTime } from '../lib/domain/wall';

const tz = 'America/Toronto';
const iso = (date: string, min: number) => new Date(wallTime(date, min, tz)).toISOString();

describe('wall clock on the days the clocks change', () => {
  it('09:00 stays 09:00 in spring and autumn', () => {
    expect(iso('2027-03-14', 9 * 60)).toBe('2027-03-14T13:00:00.000Z');
    expect(iso('2027-11-07', 9 * 60)).toBe('2027-11-07T14:00:00.000Z');
    expect(iso('2028-02-29', 9 * 60)).toBe('2028-02-29T14:00:00.000Z');
  });
  it('a night shift counts the hours really elapsed; midnight is a full end', () => {
    expect(plannedLength({ date: '2027-03-13', start: '22:00', end: '06:00' })).toBe(7);
    expect(plannedLength({ date: '2027-11-06', start: '22:00', end: '06:00' })).toBe(9);
    expect(plannedLength({ date: '2026-12-31', start: '16:00', end: '00:00' })).toBe(8);
    expect(plannedLength({ start: '22:00', end: '06:00' })).toBe(8);
  });
});
