import { gone } from '@/lib/domain/still-here';
import { spoken } from '@/lib/domain/spoken';
import { staleScreen } from '@/lib/domain/same-business';
import { langOf, say } from '@/lib/domain/errors';
import { isCtx, requireMerchant } from '@/lib/core/guard';
import { fail, ok, readJson } from '@/lib/core/http';
import { sessionFromRequest } from '@/lib/core/session';
import { answerSwap, busyAt, checkAccept, askSwap } from '@/lib/domain/swaps';

export const dynamic = 'force-dynamic';

// Premium, for oneself only: the person is the one Clover signed in, never a value sent by the browser.
// POST { shiftId, to } → ask; POST ?do=accept|decline|cancel&id=<id> → answer.
export const POST = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'premium', { action: 'staff.team_week' });
  if (!isCtx(c)) return c;
  const me = sessionFromRequest(req)?.employeeId;
  if (!me) return fail(say(langOf(req), 'Clover did not say which employee you are: open the app from Clover.'), 403);
  const q = new URL(req.url).searchParams;
  const answer = q.get('do');
  if (answer === 'accept' || answer === 'decline' || answer === 'cancel') {
    const stale = staleScreen(req, req.headers.get('x-screen'), c.merchantId);
    if (stale) return stale;
    const left = answer === 'accept' ? await gone(c.merchantId, me) : null;
    if (left) return fail(say(langOf(req), left), 403);
    const r = await answerSwap(c.merchantId, me, q.get('id') ?? '', answer);
    return r.ok ? ok({ swap: r.swap }) : fail(say(langOf(req), r.error));
  }
  const b = await readJson(req);
  if (!b) return fail(say(langOf(req), 'JSON body required'));
  const other = staleScreen(req, b.forMerchant, c.merchantId);
  if (other) return other;
  const left = await gone(c.merchantId, me);
  if (left) return fail(say(langOf(req), left), 403);
  const r = await askSwap(c.merchantId, me, b);
  return r.ok ? ok({ swap: r.swap }) : fail(say(langOf(req), r.error));
});

// Asked before the button acts: would it still be accepted? Nothing is written.
export const GET = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'premium', { action: 'staff.team_week' });
  if (!isCtx(c)) return c;
  const me = sessionFromRequest(req)?.employeeId;
  if (!me) return fail(say(langOf(req), 'Clover did not say which employee you are: open the app from Clover.'), 403);
  const stale = staleScreen(req, req.headers.get('x-screen'), c.merchantId);
  if (stale) return stale;
  const id = new URL(req.url).searchParams.get('id') ?? '';
  const r = await checkAccept(c.merchantId, me, id);
  // A shift at that time does not stop the acceptance; it is said in the question, before anything is written.
  if (r.ok) return ok((await busyAt(c.merchantId, r.swap)) ? { warn: langOf(req) === 'en' ? 'You already have a shift at that time: a manager will not be able to approve.' : 'Vous avez déjà un quart à cette heure : un gérant ne pourra pas approuver.' } : {});
  return fail(say(langOf(req), r.error), r.error === 'The shift has changed since this request: ask again.' ? 409 : 400);
});
