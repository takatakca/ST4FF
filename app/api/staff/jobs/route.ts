import { unreadable } from '@/lib/domain/plain-values';
import { once } from '@/lib/domain/once';
import { spoken } from '@/lib/domain/spoken';
import { staleScreen } from '@/lib/domain/same-business';
import { langOf, say } from '@/lib/domain/errors';
import { isCtx, requireMerchant } from '@/lib/core/guard';
import { fail, ok, readJson } from '@/lib/core/http';
import { postJob, removeJob, setJobOpen } from '@/lib/domain/jobs';

export const dynamic = 'force-dynamic';

// Manager: { title, hours, moment, details } posts; ?id=&open=1|0 opens or closes; DELETE ?id= removes.
export const POST = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'premium', { action: 'staff.schedule' });
  if (!isCtx(c)) return c;
  const q = new URL(req.url).searchParams;
  const id = q.get('id');
  if (id) {
    const stale = staleScreen(req, req.headers.get('x-screen'), c.merchantId);
    if (stale) return stale;
    return (await setJobOpen(c.merchantId, id, q.get('open') === '1')) ? ok() : fail(say(langOf(req), 'Not found'), 404);
  }
  const b = await readJson(req);
  if (!b) return fail(say(langOf(req), 'JSON body required'));
  // A list, an object or « true » where a text is expected would be stored and shown as such.
  if (unreadable(b, ['title', 'details'])) return fail(say(langOf(req), 'This value cannot be read.'));
  const other = staleScreen(req, b.forMerchant, c.merchantId);
  if (other) return other;
  const r = await once(c.merchantId, b, () => postJob(c.merchantId, b));
  return r.ok ? ok() : fail(say(langOf(req), r.error));
});

export const DELETE = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'premium', { action: 'staff.schedule' });
  if (!isCtx(c)) return c;
  const stale = staleScreen(req, req.headers.get('x-screen'), c.merchantId);
  if (stale) return stale;
  return (await removeJob(c.merchantId, new URL(req.url).searchParams.get('id') ?? '')) ? ok() : fail(say(langOf(req), 'Not found'), 404);
});
