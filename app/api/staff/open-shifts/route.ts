import { unreadable } from '@/lib/domain/plain-values';
import { tierAtLeast } from '@/lib/app';
import { once } from '@/lib/domain/once';
import { spoken } from '@/lib/domain/spoken';
import { staleScreen } from '@/lib/domain/same-business';
import { langOf, say } from '@/lib/domain/errors';
import { isCtx, requireMerchant } from '@/lib/core/guard';
import { fail, ok, readJson } from '@/lib/core/http';
import { checkApproval, decideShift, publishShift, removeOpenShift } from '@/lib/domain/open-shifts';

export const dynamic = 'force-dynamic';

// Manager: { date, start, end } offers a shift; ?id=<id>&approve=1|0 answers a person who asked; DELETE ?id= withdraws.
export const POST = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'premium', { action: 'staff.schedule' });
  if (!isCtx(c)) return c;
  const q = new URL(req.url).searchParams;
  const id = q.get('id');
  if (id) {
    const stale = staleScreen(req, req.headers.get('x-screen'), c.merchantId);
    if (stale) return stale;
    const r = await decideShift(c.merchantId, id, q.get('approve') === '1');
    return r.ok ? ok() : fail(say(langOf(req), r.error));
  }
  const b = await readJson(req);
  if (!b) return fail(say(langOf(req), 'JSON body required'));
  const other = staleScreen(req, b.forMerchant, c.merchantId);
  if (other) return other;
  if (unreadable(b, ['pauseFrom', 'pauseMinutes'])) return fail(say(langOf(req), 'This value cannot be read.'));
  // A location belongs to the VIP plan, like the locations themselves.
  if (unreadable(b, ['locationId']) || (b.locationId && !tierAtLeast(c.tier, 'vip'))) return fail(say(langOf(req), 'Choose a location.'));
  const r = await once(c.merchantId, b, () => publishShift(c.merchantId, b));
  return r.ok ? ok() : fail(say(langOf(req), r.error));
});
export const DELETE = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'premium', { action: 'staff.schedule' });
  if (!isCtx(c)) return c;
  const stale = staleScreen(req, req.headers.get('x-screen'), c.merchantId);
  if (stale) return stale;
  return (await removeOpenShift(c.merchantId, new URL(req.url).searchParams.get('id') ?? '')) ? ok() : fail(say(langOf(req), 'Not found'), 404);
});

// Asked before « Approuver »: would the shift still be given? Nothing is written.
export const GET = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'premium', { action: 'staff.schedule' });
  if (!isCtx(c)) return c;
  const stale = staleScreen(req, req.headers.get('x-screen'), c.merchantId);
  if (stale) return stale;
  const r = await checkApproval(c.merchantId, new URL(req.url).searchParams.get('id') ?? '');
  // 409: the person who asked now has a shift then; the card is read again and says so.
  return r.ok ? ok() : fail(say(langOf(req), r.error), r.error === 'The colleague already has a shift at that time.' ? 409 : 400);
});
