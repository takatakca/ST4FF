import { spoken } from '@/lib/domain/spoken';
import { staleScreen } from '@/lib/domain/same-business';
import { langOf, say } from '@/lib/domain/errors';
import { isCtx, requireMerchant } from '@/lib/core/guard';
import { fail, ok, readJson } from '@/lib/core/http';
import { sessionFromRequest } from '@/lib/core/session';
import { closeOnboarding, confirmSafety, handIn, managerMark, startOnboarding } from '@/lib/domain/onboarding';

export const dynamic = 'force-dynamic';

// Own safety points: POST ?safety=<key> (the person Clover signed in).
// Manager: POST { employeeId } opens; POST ?employee=&kind=step|doc&key=&value= marks; DELETE ?employee= closes.
export const POST = spoken(async (req: Request) => {
  const q = new URL(req.url).searchParams;
  const safety = q.get('safety');
  const handed = q.get('handed');
  const c = await requireMerchant(req, 'premium', { action: safety || handed ? 'staff.team_week' : 'staff.schedule' });
  if (!isCtx(c)) return c;
  if (safety || handed || q.get('employee')) {
    const stale = staleScreen(req, req.headers.get('x-screen'), c.merchantId);
    if (stale) return stale;
    let r;
    if (safety || handed) {
      const me = sessionFromRequest(req)?.employeeId;
      if (!me) return fail(say(langOf(req), 'Clover did not say which employee you are: open the app from Clover.'), 403);
      r = safety ? await confirmSafety(c.merchantId, me, safety) : await handIn(c.merchantId, me, handed!);
    } else r = await managerMark(c.merchantId, q.get('employee')!, q.get('kind') ?? '', q.get('key') ?? '', q.get('value') ?? '');
    return r.ok ? ok() : fail(say(langOf(req), r.error));
  }
  const b = await readJson(req);
  if (!b) return fail(say(langOf(req), 'JSON body required'));
  const other = staleScreen(req, b.forMerchant, c.merchantId);
  if (other) return other;
  const r = await startOnboarding(c.merchantId, b.employeeId);
  return r.ok ? ok() : fail(say(langOf(req), r.error));
});

export const DELETE = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'premium', { action: 'staff.schedule' });
  if (!isCtx(c)) return c;
  const stale = staleScreen(req, req.headers.get('x-screen'), c.merchantId);
  if (stale) return stale;
  return (await closeOnboarding(c.merchantId, new URL(req.url).searchParams.get('employee') ?? '')) ? ok() : fail(say(langOf(req), 'Not found'), 404);
});
