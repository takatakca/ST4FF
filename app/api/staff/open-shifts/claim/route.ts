import { gone } from '@/lib/domain/still-here';
import { spoken } from '@/lib/domain/spoken';
import { staleScreen } from '@/lib/domain/same-business';
import { langOf, say } from '@/lib/domain/errors';
import { isCtx, requireMerchant } from '@/lib/core/guard';
import { fail, ok } from '@/lib/core/http';
import { sessionFromRequest } from '@/lib/core/session';
import { checkClaim, claimShift } from '@/lib/domain/open-shifts';

export const dynamic = 'force-dynamic';

// For oneself only: POST ?id=<id>&take=1|0.
export const POST = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'premium', { action: 'staff.team_week' });
  if (!isCtx(c)) return c;
  const me = sessionFromRequest(req)?.employeeId;
  if (!me) return fail(say(langOf(req), 'Clover did not say which employee you are: open the app from Clover.'), 403);
  const stale = staleScreen(req, req.headers.get('x-screen'), c.merchantId);
  if (stale) return stale;
  const q = new URL(req.url).searchParams;
  const left = q.get('take') === '1' ? await gone(c.merchantId, me) : null;
  if (left) return fail(say(langOf(req), left), 403);
  const r = await claimShift(c.merchantId, me, q.get('id') ?? '', q.get('take') === '1');
  return r.ok ? ok() : fail(say(langOf(req), r.error));
});

// Asked before « Je le prends »: could this person still ask for it? Nothing is written.
export const GET = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'premium', { action: 'staff.team_week' });
  if (!isCtx(c)) return c;
  const me = sessionFromRequest(req)?.employeeId;
  if (!me) return fail(say(langOf(req), 'Clover did not say which employee you are: open the app from Clover.'), 403);
  const stale = staleScreen(req, req.headers.get('x-screen'), c.merchantId);
  if (stale) return stale;
  const r = await checkClaim(c.merchantId, me, new URL(req.url).searchParams.get('id') ?? '');
  // 409: someone else was first, and the card on screen no longer says the truth.
  return r.ok ? ok() : fail(say(langOf(req), r.error), r.error === 'Someone else has already asked for this shift.' ? 409 : 400);
});
