import { langOf, say } from '@/lib/domain/errors';
import { isCtx, requireMerchantOrDevice, requireMerchant } from '@/lib/core/guard';
import { fail, ok, readJson } from '@/lib/core/http';
import { listMessages, postMessage, removeMessage } from '@/lib/domain/messages';

export const dynamic = 'force-dynamic';

// GET: a signed-in person or a team device. POST { text } and DELETE ?id=: a manager or higher (never a device).
export async function GET(req: Request) {
  const c = await requireMerchantOrDevice(req, 'premium', { action: 'staff.read_messages', kind: 'team' });
  if (!isCtx(c)) return c;
  return ok({ messages: await listMessages(c.merchantId) });
}

export async function POST(req: Request) {
  const c = await requireMerchant(req, 'premium', { action: 'staff.post_messages' });
  if (!isCtx(c)) return c;
  const b = await readJson(req);
  if (!b) return fail(say(langOf(req), 'JSON body required'));
  const r = await postMessage(c.merchantId, c.actor, b.text);
  return r.ok ? ok({ message: r.message }) : fail(say(langOf(req), r.error));
}

export async function DELETE(req: Request) {
  const c = await requireMerchant(req, 'premium', { action: 'staff.post_messages' });
  if (!isCtx(c)) return c;
  return (await removeMessage(c.merchantId, new URL(req.url).searchParams.get('id') ?? '')) ? ok() : fail(say(langOf(req), 'Not found'), 404);
}
