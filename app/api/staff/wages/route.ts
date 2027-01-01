import { spoken } from '@/lib/domain/spoken';
import { staleScreen } from '@/lib/domain/same-business';
import { langOf, say } from '@/lib/domain/errors';
import { isCtx, requireMerchant } from '@/lib/core/guard';
import { fail, ok, readJson } from '@/lib/core/http';
import { setWage } from '@/lib/domain/staff';

export const dynamic = 'force-dynamic';

// { employeeId, wageCents } — hourly wage kept in ST4FF (Clover has no wage field).
export const PUT = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'base', { action: 'staff.wages' });
  if (!isCtx(c)) return c;
  const b = await readJson(req);
  if (!b) return fail(say(langOf(req), 'JSON body required'));
  const other = staleScreen(req, b.forMerchant, c.merchantId);
  if (other) return other;
  // The form sends null for text that is not a number ("20 $", "abc"): refuse it, Number(null) would save 0 $.
  if (typeof b.wageCents !== 'number') return fail(say(langOf(req), 'Enter the wage as a number, for example 17.50.'));
  const r = await setWage(c.merchantId, String(b.employeeId ?? ''), b.wageCents);
  return r.ok ? ok({ wageCents: b.wageCents, name: r.name }) : fail(say(langOf(req), r.error ?? 'Not saved'));
});
