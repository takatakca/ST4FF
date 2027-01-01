import { unreadable } from '@/lib/domain/plain-values';
import { spoken } from '@/lib/domain/spoken';
import { staleScreen } from '@/lib/domain/same-business';
import { langOf, say } from '@/lib/domain/errors';
import { isCtx, requireMerchant } from '@/lib/core/guard';
import { fail, ok, readJson } from '@/lib/core/http';
import { addPosition, assignPosition, removePosition } from '@/lib/domain/positions';

export const dynamic = 'force-dynamic';

// { name } adds; { employeeId, positionId } assigns (empty: none); DELETE ?id= removes.
export const POST = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'premium', { action: 'staff.schedule' });
  if (!isCtx(c)) return c;
  const b = await readJson(req);
  if (!b) return fail(say(langOf(req), 'JSON body required'));
  // A list, an object or « true » where a text is expected would be stored and shown as such.
  if (unreadable(b, ['name'])) return fail(say(langOf(req), 'This value cannot be read.'));
  const other = staleScreen(req, b.forMerchant, c.merchantId);
  if (other) return other;
  const r = b.name !== undefined ? await addPosition(c.merchantId, b.name) : await assignPosition(c.merchantId, b.employeeId, b.positionId);
  return r.ok ? ok() : fail(say(langOf(req), r.error));
});

export const DELETE = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'premium', { action: 'staff.schedule' });
  if (!isCtx(c)) return c;
  const stale = staleScreen(req, req.headers.get('x-screen'), c.merchantId);
  if (stale) return stale;
  const r = await removePosition(c.merchantId, new URL(req.url).searchParams.get('id') ?? '');
  return r.ok ? ok() : fail(say(langOf(req), r.error), 404);
});
