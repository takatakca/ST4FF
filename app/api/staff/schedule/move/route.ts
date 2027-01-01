import { readCheck } from '@/lib/domain/check-header';
import { spoken } from '@/lib/domain/spoken';
import { staleScreen } from '@/lib/domain/same-business';
import { langOf, say } from '@/lib/domain/errors';
import { isCtx, requireMerchant } from '@/lib/core/guard';
import { fail, ok, readJson } from '@/lib/core/http';
import { moveShift } from '@/lib/domain/move-shift';

export const dynamic = 'force-dynamic';

// { shiftId, date?, employeeId? }
export const POST = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'premium', { action: 'staff.schedule' });
  if (!isCtx(c)) return c;
  const b = await readJson(req);
  if (!b) return fail(say(langOf(req), 'JSON body required'));
  const other = staleScreen(req, b.forMerchant, c.merchantId);
  if (other) return other;
  const r = await moveShift(c.merchantId, b);
  return r.ok ? ok({ name: r.name, date: r.date }) : fail(say(langOf(req), r.error));
});

// The same refusals, before « Confirmer »: nothing is written, and a reading is not entered in the activity log.
export const GET = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'premium', { action: 'staff.schedule' });
  if (!isCtx(c)) return c;
  const q = readCheck(req);
  if (!q) return fail(say(langOf(req), 'This value cannot be read.'));
  const other = staleScreen(req, q.forMerchant, c.merchantId);
  if (other) return other;
  const r = await moveShift(c.merchantId, q, true);
  return r.ok ? ok() : fail(say(langOf(req), r.error));
});
