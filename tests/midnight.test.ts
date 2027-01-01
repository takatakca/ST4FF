import { describe, expect, it } from 'vitest';
import { weekRows } from '../lib/domain/report';
import { gap } from '../lib/domain/timeclock';

const at = (d: string, t: string) => Date.parse(`${d}T${t}:00-05:00`);
const shift = (id: string, date: string, start: string, end: string) => ({ id, employeeId: 'ANA', date, start, end });
const punch = (date: string, t: string, out: string) => ({ id: `${date}${t}`, employeeId: 'ANA', date, in: at(date, t), out: at(date, out), breaks: [], history: [] });

describe('arrivals around midnight', () => {
  it('counts an arrival after midnight as late for the evening shift', () => {
    const planned = [shift('s', '2026-12-31', '23:30', '07:30')];
    const p = punch('2027-01-01', '00:10', '07:30');
    expect(gap(p, planned)).toMatchObject({ shift: { id: 's' }, start: 40 });
    const [row] = weekRows({ from: '2026-12-28', to: '2027-01-03' }, planned, [p], [], at('2027-01-02', '12:00'));
    expect([row.late, row.absent, row.punches]).toEqual([[{ date: '2026-12-31', minutes: 40 }], [], 1]);
  });
  it('ties an arrival just before midnight to the shift after it, and leaves other days alone', () => {
    const planned = [shift('n', '2027-01-02', '00:15', '06:00')];
    expect(gap(punch('2027-01-01', '23:55', '23:59'), planned)?.start).toBe(-20);
    const days = [shift('a', '2026-12-14', '09:00', '17:00'), shift('b', '2026-12-15', '09:00', '17:00')];
    expect(gap(punch('2026-12-15', '08:00', '17:00'), days)?.shift.id).toBe('b');
    expect(gap(punch('2026-12-16', '09:00', '17:00'), days)).toBeNull();
  });
  it('puts a Monday 00:10 arrival in the week of its Sunday shift', () => {
    const planned = [shift('s', '2027-01-03', '23:30', '07:30')];
    const p = punch('2027-01-04', '00:10', '07:30');
    const first = weekRows({ from: '2026-12-28', to: '2027-01-03' }, planned, [p], [], at('2027-01-05', '12:00'));
    expect(first[0]).toMatchObject({ punches: 1, absent: [] });
    expect(weekRows({ from: '2027-01-04', to: '2027-01-10' }, planned, [p], [], at('2027-01-05', '12:00'))).toEqual([]);
  });
});
