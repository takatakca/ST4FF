import { spoken } from '@/lib/domain/spoken';
import { staleScreen } from '@/lib/domain/same-business';
import { langOf, say } from '@/lib/domain/errors';
import { isCtx, requireMerchant } from '@/lib/core/guard';
import { fail, ok } from '@/lib/core/http';
import { decideLeave } from '@/lib/domain/time-off';

export const dynamic = 'force-dynamic';

// A manager's decision: POST ?id=<id>&approve=1|0.
export const POST = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'premium', { action: 'staff.schedule' });
  if (!isCtx(c)) return c;
  const stale = staleScreen(req, req.headers.get('x-screen'), c.merchantId);
  if (stale) return stale;
  const q = new URL(req.url).searchParams;
  const r = await decideLeave(c.merchantId, q.get('id') ?? '', q.get('approve') === '1');
  return r.ok ? ok() : fail(say(langOf(req), r.error));
});
