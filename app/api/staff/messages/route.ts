import { unreadable } from '@/lib/domain/plain-values';
import { once } from '@/lib/domain/once';
import { spoken } from '@/lib/domain/spoken';
import { staleScreen } from '@/lib/domain/same-business';
import { sessionFromRequest } from '@/lib/core/session';
import { employees } from '@/lib/domain/staff';
import { langOf, say } from '@/lib/domain/errors';
import { isCtx, requireMerchantOrDevice, requireMerchant } from '@/lib/core/guard';
import { fail, ok, readJson } from '@/lib/core/http';
import { listMessages, postMessage, removeMessage } from '@/lib/domain/messages';
import { readAttachment, removeFile, saveFile } from '@/lib/domain/attachments';
import { forPerson, removeReads } from '@/lib/domain/message-reads';

export const dynamic = 'force-dynamic';

// GET: a signed-in person or a team device. POST { text } and DELETE ?id=: a manager or higher (never a device).
export const GET = spoken(async (req: Request) => {
  const c = await requireMerchantOrDevice(req, 'premium', { action: 'staff.read_messages', kind: 'team' });
  if (!isCtx(c)) return c;
  // A team device shows only what is for everyone; a person also sees what is addressed to them.
  const all = await listMessages(c.merchantId);
  const me = c.device ? '' : sessionFromRequest(req)?.employeeId ?? '';
  const writer = !c.device && (await requireMerchant(req, 'premium', { action: 'staff.post_messages' }));
  const everything = writer && isCtx(writer);
  return ok({ messages: everything ? all : all.filter((m) => forPerson(m, me)) });
});

export const POST = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'premium', { action: 'staff.post_messages' });
  if (!isCtx(c)) return c;
  const b = await readJson(req);
  if (!b) return fail(say(langOf(req), 'JSON body required'));
  // A list, an object or « true » where a text is expected would be stored and shown as such.
  if (unreadable(b, ['text']) || (b.to !== undefined && !Array.isArray(b.to))) return fail(say(langOf(req), 'This value cannot be read.'));
  const other = staleScreen(req, b.forMerchant, c.merchantId);
  if (other) return other;
  // The session keeps the bare name: take the list's one, which tells homonyms apart.
  const me = sessionFromRequest(req)?.employeeId;
  const to = Array.isArray(b.to) ? [...new Set(b.to.map(String))] : [];
  // Refused rather than shortened: nobody ticked would be left out without being told.
  if (to.length > 200) return fail(say(langOf(req), 'Choose at most 200 people, or tick nobody to reach the whole team.'));
  const roster = me || to.length ? await employees(c.merchantId) : null;
  if (to.length && !roster?.ok) return fail(say(langOf(req), roster?.error ?? 'Not saved'));
  if (roster?.ok && to.some((id) => !roster.list.some((e) => e.id === id))) return fail(say(langOf(req), 'Employee is not active in Clover.'));
  const author = (roster?.ok ? roster.list.find((e) => e.id === me)?.name : undefined) ?? c.actor;
  const attached = readAttachment(b.file);
  if (attached && !attached.ok) return fail(say(langOf(req), attached.error));
  const r = await once(c.merchantId, b, async () => {
    const posted = await postMessage(c.merchantId, author, b.text, to, me ?? undefined, attached?.file);
    if (posted.ok && attached) await saveFile(c.merchantId, posted.message.id, attached.data);
    return posted;
  });
  return r.ok ? ok({ message: r.message }) : fail(say(langOf(req), r.error));
});

export const DELETE = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'premium', { action: 'staff.post_messages' });
  if (!isCtx(c)) return c;
  const stale = staleScreen(req, req.headers.get('x-screen'), c.merchantId);
  if (stale) return stale;
  const id = new URL(req.url).searchParams.get('id') ?? '';
  if (!(await removeMessage(c.merchantId, id))) return fail(say(langOf(req), 'Not found'), 404);
  await removeReads(c.merchantId, id);
  await removeFile(c.merchantId, id);
  return ok();
});
