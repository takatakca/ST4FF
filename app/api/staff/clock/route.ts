import { gone } from '@/lib/domain/still-here';
import { spoken } from '@/lib/domain/spoken';
import { staleScreen } from '@/lib/domain/same-business';
import { langOf, say } from '@/lib/domain/errors';
import { isCtx, requireMerchant } from '@/lib/core/guard';
import { fail, ok } from '@/lib/core/http';
import { sessionFromRequest } from '@/lib/core/session';
import { clock, deviceOf, type Action } from '@/lib/domain/timeclock';

export const dynamic = 'force-dynamic';

// For oneself only: POST ?do=in|break|resume|out.
export const POST = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'premium', { action: 'staff.team_week' });
  if (!isCtx(c)) return c;
  const me = sessionFromRequest(req)?.employeeId;
  if (!me) return fail(say(langOf(req), 'Clover did not say which employee you are: open the app from Clover.'), 403);
  const stale = staleScreen(req, req.headers.get('x-screen'), c.merchantId);
  if (stale) return stale;
  const q = new URL(req.url).searchParams;
  const action = q.get('do') as Action;
  if (!['in', 'break', 'resume', 'out'].includes(action)) return fail(say(langOf(req), 'Not found'), 404);
  const left = action === 'in' ? await gone(c.merchantId, me) : null;
  if (left) return fail(say(langOf(req), left), 403);
  const r = await clock(c.merchantId, me, action, Date.now(), deviceOf(req.headers.get('user-agent')));
  return r.ok ? ok() : fail(say(langOf(req), r.error));
});
