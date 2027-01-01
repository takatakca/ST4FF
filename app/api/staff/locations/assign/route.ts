import { spoken } from '@/lib/domain/spoken';
import { staleScreen } from '@/lib/domain/same-business';
import { langOf, say } from '@/lib/domain/errors';
import { isCtx, requireMerchant } from '@/lib/core/guard';
import { fail, ok, readJson } from '@/lib/core/http';
import { assignPerson } from '@/lib/domain/places';

export const dynamic = 'force-dynamic';

// { employeeId, locationId } — an empty location removes the assignment.
export const POST = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'vip', { action: 'staff.locations' });
  if (!isCtx(c)) return c;
  const b = await readJson(req);
  if (!b) return fail(say(langOf(req), 'JSON body required'));
  const other = staleScreen(req, b.forMerchant, c.merchantId);
  if (other) return other;
  const r = await assignPerson(c.merchantId, b.employeeId, b.locationId);
  return r.ok ? ok() : fail(say(langOf(req), r.error));
});
