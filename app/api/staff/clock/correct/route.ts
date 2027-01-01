import { unreadable } from '@/lib/domain/plain-values';
import { readCheck } from '@/lib/domain/check-header';
import { spoken } from '@/lib/domain/spoken';
import { staleScreen } from '@/lib/domain/same-business';
import { langOf, say } from '@/lib/domain/errors';
import { isCtx, requireMerchant } from '@/lib/core/guard';
import { fail, ok, readJson } from '@/lib/core/http';
import { correct } from '@/lib/domain/timeclock';

export const dynamic = 'force-dynamic';

// A manager's correction or missing punch: { punch? , employeeId, date, in, out?, breakFrom?, breakTo? }.
export const POST = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'premium', { action: 'staff.schedule' });
  if (!isCtx(c)) return c;
  const b = await readJson(req);
  if (!b) return fail(say(langOf(req), 'JSON body required'));
  const other = staleScreen(req, b.forMerchant, c.merchantId);
  if (other) return other;
  // A list or « false » as a time would be read as empty and change the punch.
  if (unreadable(b, ['punch', 'employeeId', 'date', 'in', 'out', 'breakFrom', 'breakTo'])) return fail(say(langOf(req), 'This value cannot be read.'));
  const r = await correct(c.merchantId, c.actor, b);
  return r.ok ? ok() : fail(say(langOf(req), r.error));
});

// The same checks, before the form is sent: nothing is written, and a reading is not entered in the activity log.
export const GET = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'premium', { action: 'staff.schedule' });
  if (!isCtx(c)) return c;
  const q = readCheck(req);
  if (!q) return fail(say(langOf(req), 'This value cannot be read.'));
  const other = staleScreen(req, q.forMerchant, c.merchantId);
  if (other) return other;
  const r = await correct(c.merchantId, c.actor, q, Date.now(), true);
  return r.ok ? ok() : fail(say(langOf(req), r.error));
});
