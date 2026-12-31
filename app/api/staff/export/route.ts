import { langOf, say } from '@/lib/domain/errors';
import { isCtx, requireMerchant } from '@/lib/core/guard';
import { fail } from '@/lib/core/http';
import { localDate } from '@/lib/core/time';
import { csv } from '@/lib/domain/rules';
import { weekOf, weekReport } from '@/lib/domain/staff';

export const dynamic = 'force-dynamic';

// VIP: one week of payroll as CSV (?week=0 this week, -1 last week…). Wages, so staff.wages; every export is logged.
export async function GET(req: Request) {
  const c = await requireMerchant(req, 'vip', { action: 'staff.wages', audit: 'always' });
  if (!isCtx(c)) return c;
  const offset = Math.max(-52, Math.min(0, Number(new URL(req.url).searchParams.get('week') ?? 0) || 0));
  const w = weekOf(localDate(), offset);
  const r = await weekReport(c.merchantId, w.from, w.to);
  if (!r.ok) return fail(say(langOf(req), r.error), 502);
  const money = (cents: number | null) => (cents === null ? '' : (cents / 100).toFixed(2));
  const body = csv([
    ['week_from', 'week_to', 'employee_id', 'name', 'regular_hours', 'overtime_hours', 'gross_pay_cad'],
    ...r.rows.map((x) => [w.from, w.to, x.employeeId, x.name, x.regularHours.toFixed(2), x.overtimeHours.toFixed(2), money(x.payCents)]),
  ]);
  return new Response(body, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="paie-${w.from}.csv"`, 'cache-control': 'no-store' } });
}
