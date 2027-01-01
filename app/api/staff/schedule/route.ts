import { weekOffset } from '@/lib/domain/week-offset';
import { listAvailability, outside } from '@/lib/domain/availability';
import { listRequests } from '@/lib/domain/time-off';
import { spoken } from '@/lib/domain/spoken';
import { staleScreen } from '@/lib/domain/same-business';
import { oddDate } from '@/lib/domain/date-check';
import { langOf, say } from '@/lib/domain/errors';
import { isCtx, requireMerchant } from '@/lib/core/guard';
import { fail, ok, readJson } from '@/lib/core/http';
import { localDate } from '@/lib/core/time';
import { listLeave, onLeave, waitingOn } from '@/lib/domain/leave';
import { copyWeek, planShift, removeShift, weekOf } from '@/lib/domain/staff';

export const dynamic = 'force-dynamic';

// Premium: { employeeId, date, start "HH:MM", end "HH:MM" } → a planned shift (compared with Clover's real shifts).
export const POST = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'premium', { action: 'staff.schedule' });
  if (!isCtx(c)) return c;
  const b = await readJson(req);
  if (!b) return fail(say(langOf(req), 'JSON body required'));
  const other = staleScreen(req, b.forMerchant, c.merchantId);
  if (other) return other;
  // { copyWeek: 0 } copies the previous week into this one (1 = into next week).
  if (b.copyWeek !== undefined) {
    const asked = weekOffset(b.copyWeek);
    if (asked === null) return fail(say(langOf(req), 'This value cannot be read.'));
    const offset = Math.max(-52, Math.min(53, asked));
    const copied = await copyWeek(c.merchantId, weekOf(localDate(), offset).from);
    return copied.ok ? ok({ added: copied.added, skipped: copied.skipped, onLeave: copied.onLeave }) : fail(say(langOf(req), copied.error));
  }
  const r = await planShift(c.merchantId, b);
  return r.ok ? ok({ planned: r.planned, name: r.name, far: oddDate(r.planned.date) === 'far', outside: outside((await listAvailability(c.merchantId)).get(r.planned.employeeId), r.planned), onLeave: onLeave(await listLeave(c.merchantId), r.planned.employeeId, r.planned.date), askedOff: waitingOn(await listRequests(c.merchantId), r.planned.date, r.planned.date, r.planned.employeeId).length > 0 }) : fail(say(langOf(req), r.error));
});

export const DELETE = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'premium', { action: 'staff.schedule' });
  if (!isCtx(c)) return c;
  const stale = staleScreen(req, req.headers.get('x-screen'), c.merchantId);
  if (stale) return stale;
  return (await removeShift(c.merchantId, new URL(req.url).searchParams.get('id') ?? '')) ? ok() : fail(say(langOf(req), 'Not found'), 404);
});
