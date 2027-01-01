import { spoken } from '@/lib/domain/spoken';
import { staleScreen } from '@/lib/domain/same-business';
import { isCtx, requireMerchant } from '@/lib/core/guard';
import { fail } from '@/lib/core/http';
import { langOf, say } from '@/lib/domain/errors';
import { payroll, payrollCsv, period } from '@/lib/domain/payroll';

export const dynamic = 'force-dynamic';

// VIP: payroll file (?week=0 last week of the period, ?weeks=1..6, ?format=csv|json). Wages, so staff.wages; every
// export is logged. Downloaded by a person; nothing is sent to another system.
export const GET = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'vip', { action: 'staff.wages', audit: 'always' });
  if (!isCtx(c)) return c;
  const other = staleScreen(req, req.headers.get('x-for-merchant'), c.merchantId);
  if (other) return other;
  const q = new URL(req.url).searchParams;
  const p = period(q.get('week'), q.get('weeks'));
  const r = await payroll(c.merchantId, p.offset, p.weeks);
  // The download is a plain link: on failure the browser shows the answer, so it gets a sentence, not JSON.
  if (!r.ok) return req.headers.get('accept')?.includes('text/html')
    ? new Response(say(langOf(req), r.error), { status: 502, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } })
    : fail(say(langOf(req), r.error), 502);
  const json = q.get('format') === 'json';
  return new Response(json ? JSON.stringify(r.data, null, 2) : payrollCsv(r.data), {
    headers: { 'content-type': `${json ? 'application/json' : 'text/csv'}; charset=utf-8`, 'content-disposition': `attachment; filename="paie-${r.data.from}_${r.data.to}.${json ? 'json' : 'csv'}"`, 'cache-control': 'no-store' },
  });
});
