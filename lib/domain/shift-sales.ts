// Premium — each Clover shift of the week next to the sales collected while it ran. The sales are the whole store's:
// shifts that overlap share the same sales, so `together` says how many people were on the clock with this one.
import { localDate } from '../core/time';

export interface ShiftInput { employeeId: string; name: string; start: number; end: number; open: boolean; wageCents: number | null }
export interface PaymentInput { at: number; netCents: number }
export interface ShiftSales { employeeId: string; name: string; date: string; start: number; end: number; open: boolean; hours: number; costCents: number | null; salesCents: number | null; together: number }

/** `payments` null = Clover did not give them: sales are unknown, not zero. */
export function shiftSales(shifts: ShiftInput[], payments: PaymentInput[] | null): ShiftSales[] {
  return shifts
    .filter((s) => s.end > s.start)
    .sort((a, b) => a.start - b.start || a.name.localeCompare(b.name))
    .map((s) => {
      const hours = (s.end - s.start) / 3_600_000;
      return {
        employeeId: s.employeeId, name: s.name, date: localDate(s.start), start: s.start, end: s.end, open: s.open,
        hours: Math.round(hours * 100) / 100,
        costCents: s.wageCents === null ? null : Math.round(hours * s.wageCents),
        salesCents: payments ? payments.filter((p) => p.at >= s.start && p.at < s.end).reduce((t, p) => t + p.netCents, 0) : null,
        together: shifts.filter((o) => o !== s && o.employeeId !== s.employeeId && o.start < s.end && s.start < o.end).length,
      };
    });
}
