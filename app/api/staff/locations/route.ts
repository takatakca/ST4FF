import { unreadable } from '@/lib/domain/plain-values';
import { spoken } from '@/lib/domain/spoken';
import { staleScreen } from '@/lib/domain/same-business';
import { isCtx, requireMerchant } from '@/lib/core/guard';
import { fail, ok, readJson } from '@/lib/core/http';
import { langOf, say } from '@/lib/domain/errors';
import { addLocation, removeLocation, setLocationRoles } from '@/lib/domain/locations';

export const dynamic = 'force-dynamic';

// VIP, owner by default: POST { name } · PUT { id, <action>: role | 'general' } · DELETE ?id=. Configuration only.
const gate = (req: Request) => requireMerchant(req, 'vip', { action: 'staff.locations' });

export const POST = spoken(async (req: Request) => {
  const c = await gate(req);
  if (!isCtx(c)) return c;
  const b = await readJson(req);
  if (!b) return fail(say(langOf(req), 'JSON body required'));
  // A list, an object or « true » where a text is expected would be stored and shown as such.
  if (unreadable(b, ['name'])) return fail(say(langOf(req), 'This value cannot be read.'));
  const other = staleScreen(req, b.forMerchant, c.merchantId);
  if (other) return other;
  const r = await addLocation(c.merchantId, b.name);
  return r.ok ? ok({ location: r.location }) : fail(say(langOf(req), r.error));
});

export const PUT = spoken(async (req: Request) => {
  const c = await gate(req);
  if (!isCtx(c)) return c;
  const b = await readJson(req);
  if (!b) return fail(say(langOf(req), 'JSON body required'));
  // A list, an object or « true » where a text is expected would be stored and shown as such.
  if (unreadable(b, ['name'])) return fail(say(langOf(req), 'This value cannot be read.'));
  const other = staleScreen(req, b.forMerchant, c.merchantId);
  if (other) return other;
  const location = await setLocationRoles(c.merchantId, String(b.id ?? ''), b);
  return location ? ok({ location }) : fail(say(langOf(req), 'Not found'), 404);
});

export const DELETE = spoken(async (req: Request) => {
  const c = await gate(req);
  if (!isCtx(c)) return c;
  const stale = staleScreen(req, req.headers.get('x-screen'), c.merchantId);
  if (stale) return stale;
  return (await removeLocation(c.merchantId, new URL(req.url).searchParams.get('id') ?? '')) ? ok() : fail(say(langOf(req), 'Not found'), 404);
});
