import { weekOffset } from '@/lib/domain/week-offset';
import { unreadable } from '@/lib/domain/plain-values';
import { readCheck } from '@/lib/domain/check-header';
import { spoken } from '@/lib/domain/spoken';
import { staleScreen } from '@/lib/domain/same-business';
import { langOf, say } from '@/lib/domain/errors';
import { isCtx, requireMerchant } from '@/lib/core/guard';
import { fail, ok, readJson } from '@/lib/core/http';
import { localDate } from '@/lib/core/time';
import { weekOf } from '@/lib/domain/staff';
import { applyTemplate, removeTemplate, saveTemplate, checkTemplate } from '@/lib/domain/templates';

export const dynamic = 'force-dynamic';

const monday = (week: number) => weekOf(localDate(), Math.max(-4, Math.min(53, week))).from;

// Premium: POST { name, week } keeps that week as a template; POST { apply: id, week } fills that week from one.
export const POST = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'premium', { action: 'staff.schedule' });
  if (!isCtx(c)) return c;
  const b = await readJson(req);
  if (!b) return fail(say(langOf(req), 'JSON body required'));
  // A list, an object or « true » where a text is expected would be stored and shown as such.
  if (unreadable(b, ['name'])) return fail(say(langOf(req), 'This value cannot be read.'));
  const other = staleScreen(req, b.forMerchant, c.merchantId);
  if (other) return other;
  // No week sent means this one; a week that cannot be read is refused.
  const week = b.week === undefined ? 0 : weekOffset(b.week);
  if (week === null) return fail(say(langOf(req), 'This value cannot be read.'));
  // The shared form leaves an untouched list out of the body: the form says that it applies a template.
  if (b.apply !== undefined || b.act === 'apply') {
    const r = await applyTemplate(c.merchantId, String(b.apply ?? ''), monday(week), String(b.role ?? ''), String(b.location ?? ''), String(b.position ?? ''));
    return r.ok ? ok({ added: r.added, skipped: r.skipped, gone: r.gone, onLeave: r.onLeave }) : fail(say(langOf(req), r.error));
  }
  const r = await saveTemplate(c.merchantId, b.name, monday(week));
  return r.ok ? ok({ name: r.template.name, count: r.template.shifts.length }) : fail(say(langOf(req), r.error));
});

export const DELETE = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'premium', { action: 'staff.schedule' });
  if (!isCtx(c)) return c;
  const stale = staleScreen(req, req.headers.get('x-screen'), c.merchantId);
  if (stale) return stale;
  return (await removeTemplate(c.merchantId, new URL(req.url).searchParams.get('id') ?? '')) ? ok() : fail(say(langOf(req), 'Not found'), 404);
});

// The same refusals, before the form is sent: nothing is written, and a reading is not entered in the activity log.
export const GET = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'premium', { action: 'staff.schedule' });
  if (!isCtx(c)) return c;
  const q = readCheck(req);
  if (!q) return fail(say(langOf(req), 'This value cannot be read.'));
  const other = staleScreen(req, q.forMerchant, c.merchantId);
  if (other) return other;
  const week = q.week === undefined ? 0 : weekOffset(q.week);
  if (week === null) return fail(say(langOf(req), 'This value cannot be read.'));
  const r = await checkTemplate(c.merchantId, q.name, monday(week));
  return r.ok ? ok() : fail(say(langOf(req), r.error));
});
