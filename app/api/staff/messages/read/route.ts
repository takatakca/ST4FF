import { spoken } from '@/lib/domain/spoken';
import { staleScreen } from '@/lib/domain/same-business';
import { langOf, say } from '@/lib/domain/errors';
import { isCtx, requireMerchant } from '@/lib/core/guard';
import { fail, ok } from '@/lib/core/http';
import { sessionFromRequest } from '@/lib/core/session';
import { markRead } from '@/lib/domain/message-reads';

export const dynamic = 'force-dynamic';

// For oneself only: POST ?id=<message> records « I have read it ».
export const POST = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'premium', { action: 'staff.read_messages' });
  if (!isCtx(c)) return c;
  const me = sessionFromRequest(req)?.employeeId;
  if (!me) return fail(say(langOf(req), 'Clover did not say which employee you are: open the app from Clover.'), 403);
  const stale = staleScreen(req, req.headers.get('x-screen'), c.merchantId);
  if (stale) return stale;
  return (await markRead(c.merchantId, me, new URL(req.url).searchParams.get('id') ?? '')) ? ok() : fail(say(langOf(req), 'Not found'), 404);
});
