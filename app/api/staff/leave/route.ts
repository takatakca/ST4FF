import { readCheck } from '@/lib/domain/check-header';
import { spoken } from '@/lib/domain/spoken';
import { staleScreen } from '@/lib/domain/same-business';
import { employees } from '@/lib/domain/staff';
import { oddDate } from '@/lib/domain/date-check';
import { langOf, say } from '@/lib/domain/errors';
import { isCtx, requireMerchant } from '@/lib/core/guard';
import { fail, ok, readJson } from '@/lib/core/http';
import { addLeave, removeLeave } from '@/lib/domain/leave';

export const dynamic = 'force-dynamic';

// Premium: POST { employeeId, from, to? } and DELETE ?id= — time off entered by a manager (no reason).
export const POST = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'premium', { action: 'staff.schedule' });
  if (!isCtx(c)) return c;
  const b = await readJson(req);
  if (!b) return fail(say(langOf(req), 'JSON body required'));
  const other = staleScreen(req, b.forMerchant, c.merchantId);
  if (other) return other;
  const r = await addLeave(c.merchantId, b);
  return r.ok ? ok({ name: (await employees(c.merchantId).then((e) => (e.ok ? e.list : []))).find((x) => x.id === r.leave.employeeId)?.name ?? '', leave: r.leave, past: oddDate(r.leave.to) === 'past', far: oddDate(r.leave.from) === 'far' }) : fail(say(langOf(req), r.error));
});

export const DELETE = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'premium', { action: 'staff.schedule' });
  if (!isCtx(c)) return c;
  const stale = staleScreen(req, req.headers.get('x-screen'), c.merchantId);
  if (stale) return stale;
  return (await removeLeave(c.merchantId, new URL(req.url).searchParams.get('id') ?? '')) ? ok() : fail(say(langOf(req), 'Not found'), 404);
});

// The same refusals, before the form is sent: nothing is written, and a reading is not entered in the activity log.
export const GET = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'premium', { action: 'staff.schedule' });
  if (!isCtx(c)) return c;
  const q = readCheck(req);
  if (!q) return fail(say(langOf(req), 'This value cannot be read.'));
  const other = staleScreen(req, q.forMerchant, c.merchantId);
  if (other) return other;
  const r = await addLeave(c.merchantId, q, true);
  return r.ok ? ok() : fail(say(langOf(req), r.error));
});
