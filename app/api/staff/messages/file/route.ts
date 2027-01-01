import { spoken } from '@/lib/domain/spoken';
import { langOf, say } from '@/lib/domain/errors';
import { isCtx, requireMerchant } from '@/lib/core/guard';
import { fail } from '@/lib/core/http';
import { sessionFromRequest } from '@/lib/core/session';
import { getStore } from '@/lib/core/store';
import { fileData } from '@/lib/domain/attachments';
import { forPerson } from '@/lib/domain/message-reads';
import { MESSAGES, type Message } from '@/lib/domain/messages';

export const dynamic = 'force-dynamic';

// GET ?id=<message> → its file, for the people the message is for and for those who write messages.
export const GET = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'premium', { action: 'staff.read_messages' });
  if (!isCtx(c)) return c;
  const id = new URL(req.url).searchParams.get('id') ?? '';
  const d = await getStore().get<Message>(MESSAGES, id);
  const m = d && d.merchantId === c.merchantId ? d.data : null;
  const writer = isCtx(await requireMerchant(req, 'premium', { action: 'staff.post_messages' }));
  const bytes = m?.file && (writer || forPerson(m, sessionFromRequest(req)?.employeeId ?? '')) ? await fileData(c.merchantId, id) : null;
  if (!m?.file || !bytes) return fail(say(langOf(req), 'Not found'), 404);
  return new Response(new Uint8Array(bytes), { headers: {
    'content-type': m.file.type, 'content-disposition': `attachment; filename="${m.file.name.replace(/[^\x20-\x7e]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(m.file.name)}`,
    'x-content-type-options': 'nosniff', 'cache-control': 'private, no-store',
  } });
});
