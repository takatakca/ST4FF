import { spoken } from '@/lib/domain/spoken';
import { staleScreen } from '@/lib/domain/same-business';
import { langOf, say } from '@/lib/domain/errors';
import { isCtx, requireMerchant } from '@/lib/core/guard';
import { fail, ok, readJson } from '@/lib/core/http';
import { removeCertificate, saveCertificate } from '@/lib/domain/certificates';

export const dynamic = 'force-dynamic';

// A manager records a deadline: { employeeId, kind, expires }; DELETE ?employee=<id>&kind=<kind> removes it.
export const POST = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'premium', { action: 'staff.schedule' });
  if (!isCtx(c)) return c;
  const b = await readJson(req);
  if (!b) return fail(say(langOf(req), 'JSON body required'));
  const other = staleScreen(req, b.forMerchant, c.merchantId);
  if (other) return other;
  const r = await saveCertificate(c.merchantId, b);
  return r.ok ? ok() : fail(say(langOf(req), r.error));
});

export const DELETE = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'premium', { action: 'staff.schedule' });
  if (!isCtx(c)) return c;
  const stale = staleScreen(req, req.headers.get('x-screen'), c.merchantId);
  if (stale) return stale;
  const q = new URL(req.url).searchParams;
  return (await removeCertificate(c.merchantId, q.get('employee') ?? '', q.get('kind') ?? '')) ? ok() : fail(say(langOf(req), 'Not found'), 404);
});
