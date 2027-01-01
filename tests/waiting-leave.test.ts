import { describe, expect, it } from 'vitest';
import { waitingOn } from '../lib/domain/leave';

describe('time off asked for, not answered yet', () => {
  it('is found on the days it touches, for the person, and only while waiting', () => {
    const r = (id: string, employeeId: string, from: string, to: string, state = 'asked') => ({ id, employeeId, from, to, state });
    const all = [r('a', 'E1', '2027-01-04', '2027-01-06'), r('b', 'E2', '2027-01-10', '2027-01-12'), r('c', 'E1', '2027-01-05', '2027-01-05', 'refused')];
    expect(waitingOn(all, '2027-01-03', '2027-01-09').map((x) => x.id)).toEqual(['a']);
    expect([waitingOn(all, '2027-01-06', '2027-01-06', 'E1').length, waitingOn(all, '2027-01-07', '2027-01-07', 'E1').length, waitingOn(all, '2027-01-11', '2027-01-11', 'E1').length]).toEqual([1, 0, 0]);
  });
});
