import { langOf, say } from '@/lib/domain/errors';
import { isCtx, requireMerchant } from '@/lib/core/guard';
import { fail, ok, readJson } from '@/lib/core/http';
import { setWage } from '@/lib/domain/staff';

export const dynamic = 'force-dynamic';

// { employeeId, wageCents } — hourly wage kept in ST4FF (Clover has no wage field).
export async function PUT(req: Request) {
  const c = await requireMerchant(req, 'base', { action: 'staff.wages' });
  if (!isCtx(c)) return c;
  const b = await readJson(req);
  if (!b) return fail(say(langOf(req), 'JSON body required'));
  const r = await setWage(c.merchantId, String(b.employeeId ?? ''), Number(b.wageCents));
  return r.ok ? ok() : fail(say(langOf(req), r.error ?? 'Not saved'));
}
