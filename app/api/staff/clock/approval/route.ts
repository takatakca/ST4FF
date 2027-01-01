import { gone } from '@/lib/domain/still-here';
import { spoken } from '@/lib/domain/spoken';
import { staleScreen } from '@/lib/domain/same-business';
import { langOf, say } from '@/lib/domain/errors';
import { isCtx, requireMerchant } from '@/lib/core/guard';
import { fail, ok } from '@/lib/core/http';
import { sessionFromRequest } from '@/lib/core/session';
import { answered, approvalStamp, askApproval, decideApproval } from '@/lib/domain/early-approval';
import { tooEarly } from '@/lib/domain/timeclock';

export const dynamic = 'force-dynamic';

// POST → the person asks to clock in early; POST ?id=&approve=1|0 → a manager answers.
export const POST = spoken(async (req: Request) => {
  const q = new URL(req.url).searchParams;
  const id = q.get('id');
  const c = await requireMerchant(req, 'premium', { action: id ? 'staff.schedule' : 'staff.team_week' });
  if (!isCtx(c)) return c;
  const stale = staleScreen(req, req.headers.get('x-screen'), c.merchantId);
  if (stale) return stale;
  if (id) return (await decideApproval(c.merchantId, id, q.get('approve') === '1')) ? ok() : fail(say(langOf(req), 'Not found'), 404);
  const me = sessionFromRequest(req)?.employeeId;
  if (!me) return fail(say(langOf(req), 'Clover did not say which employee you are: open the app from Clover.'), 403);
  const left = await gone(c.merchantId, me);
  if (left) return fail(say(langOf(req), left), 403);
  const early = await tooEarly(c.merchantId, me);
  if (!early?.blocked) return fail(say(langOf(req), 'You can clock in now: no approval is needed.'));
  const r = await askApproval(c.merchantId, me, early);
  return r.ok ? ok() : fail(say(langOf(req), r.error));
});

// GET → a short text that changes when there is something new to show on the time clock.
// GET ?id= → asked by « Permettre » and « Refuser » before they answer: 409 when somebody else already did.
export const GET = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'premium', { action: 'staff.team_week' });
  if (!isCtx(c)) return c;
  const manager = await requireMerchant(req, 'premium', { action: 'staff.schedule' });
  const id = new URL(req.url).searchParams.get('id');
  if (id) {
    if (!isCtx(manager)) return manager;
    return (await answered(c.merchantId, id)) ? fail(say(langOf(req), 'Not found'), 409) : ok({});
  }
  return ok({ stamp: await approvalStamp(c.merchantId, sessionFromRequest(req)?.employeeId ?? '', isCtx(manager)) });
});
