import { gone } from '@/lib/domain/still-here';
import { spoken } from '@/lib/domain/spoken';
import { staleScreen } from '@/lib/domain/same-business';
import { langOf, say } from '@/lib/domain/errors';
import { isCtx, requireMerchant } from '@/lib/core/guard';
import { fail, ok, readJson } from '@/lib/core/http';
import { sessionFromRequest } from '@/lib/core/session';
import { saveAvailability } from '@/lib/domain/availability';
import { askLeave, cancelLeaveRequest } from '@/lib/domain/time-off';

export const dynamic = 'force-dynamic';

// For oneself only: { from, to } asks for time off; { days } saves availability; ?cancel=<id> takes a request back.
export const POST = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'premium', { action: 'staff.team_week' });
  if (!isCtx(c)) return c;
  const me = sessionFromRequest(req)?.employeeId;
  if (!me) return fail(say(langOf(req), 'Clover did not say which employee you are: open the app from Clover.'), 403);
  const q = new URL(req.url).searchParams;
  const cancel = q.get('cancel');
  if (cancel) {
    const stale = staleScreen(req, req.headers.get('x-screen'), c.merchantId);
    if (stale) return stale;
    const r = await cancelLeaveRequest(c.merchantId, me, cancel);
    return r.ok ? ok() : fail(say(langOf(req), r.error));
  }
  const b = await readJson(req);
  if (!b) return fail(say(langOf(req), 'JSON body required'));
  const other = staleScreen(req, b.forMerchant, c.merchantId);
  if (other) return other;
  const left = await gone(c.merchantId, me);
  if (left) return fail(say(langOf(req), left), 403);
  const r = b.days !== undefined ? await saveAvailability(c.merchantId, me, b.days) : await askLeave(c.merchantId, me, b);
  return r.ok ? ok() : fail(say(langOf(req), r.error));
});
