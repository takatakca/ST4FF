import { unreadable } from '@/lib/domain/plain-values';
import { spoken } from '@/lib/domain/spoken';
import { staleScreen } from '@/lib/domain/same-business';
import { langOf, say } from '@/lib/domain/errors';
import { isCtx, requireMerchant } from '@/lib/core/guard';
import { fail, ok, readJson } from '@/lib/core/http';
import { saveClockRules } from '@/lib/domain/clock-rules';

export const dynamic = 'force-dynamic';

// { early: off|warn|block, tolerance, maxHours, afterEnd } — both rules are off until the business turns them on.
export const POST = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'premium', { action: 'staff.schedule' });
  if (!isCtx(c)) return c;
  const b = await readJson(req);
  if (!b) return fail(say(langOf(req), 'JSON body required'));
  const other = staleScreen(req, b.forMerchant, c.merchantId);
  if (other) return other;
  if (unreadable(b, ['closeAt'])) return fail(say(langOf(req), 'This value cannot be read.'));
  const r = await saveClockRules(c.merchantId, b);
  return r.ok ? ok() : fail(say(langOf(req), r.error));
});
