import { spoken } from '@/lib/domain/spoken';
import { staleScreen } from '@/lib/domain/same-business';
import { langOf, say } from '@/lib/domain/errors';
import { isCtx, requireMerchant } from '@/lib/core/guard';
import { fail, ok, readJson } from '@/lib/core/http';
import { setPause } from '@/lib/domain/planned-pause';

export const dynamic = 'force-dynamic';

// { shiftId, from, minutes } — both empty removes the planned break.
export const POST = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'premium', { action: 'staff.schedule' });
  if (!isCtx(c)) return c;
  const b = await readJson(req);
  if (!b) return fail(say(langOf(req), 'JSON body required'));
  const other = staleScreen(req, b.forMerchant, c.merchantId);
  if (other) return other;
  const r = await setPause(c.merchantId, b.shiftId, b.from, b.minutes);
  return r.ok ? ok() : fail(say(langOf(req), r.error));
});
