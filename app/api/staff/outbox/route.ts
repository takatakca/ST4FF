import { spoken } from '@/lib/domain/spoken';
import { staleScreen } from '@/lib/domain/same-business';
import { isCtx, requireMerchant } from '@/lib/core/guard';
import { fail, ok } from '@/lib/core/http';
import { langOf, say } from '@/lib/domain/errors';
import { act } from '@/lib/domain/outbox';

export const dynamic = 'force-dynamic';

// VIP: POST ?id=&do=retry|cancel on one queued alert.
export const POST = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'vip', { action: 'staff.view' });
  if (!isCtx(c)) return c;
  const stale = staleScreen(req, req.headers.get('x-screen'), c.merchantId);
  if (stale) return stale;
  const q = new URL(req.url).searchParams;
  const what = q.get('do');
  if (what !== 'retry' && what !== 'cancel') return fail(say(langOf(req), 'Not found'), 404);
  const item = await act(c.merchantId, q.get('id') ?? '', what);
  return item ? ok({ item }) : fail(say(langOf(req), 'Not found'), 404);
});
