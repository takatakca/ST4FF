import { isDay } from '@/lib/domain/is-day';
import { spoken } from '@/lib/domain/spoken';
import { staleScreen } from '@/lib/domain/same-business';
import { langOf, say } from '@/lib/domain/errors';
import { isCtx, requireMerchant } from '@/lib/core/guard';
import { fail, ok, readJson } from '@/lib/core/http';
import { publishWeek, setManualPublish } from '@/lib/domain/publish';

export const dynamic = 'force-dynamic';

// { mode: 'manual' | 'instant' } sets the way shifts are shown; { week: 'YYYY-MM-DD' } publishes that week's drafts.
export const POST = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'premium', { action: 'staff.schedule' });
  if (!isCtx(c)) return c;
  const b = await readJson(req);
  if (!b) return fail(say(langOf(req), 'JSON body required'));
  const other = staleScreen(req, b.forMerchant, c.merchantId);
  if (other) return other;
  if (b.mode === 'manual' || b.mode === 'instant') return (await setManualPublish(c.merchantId, b.mode === 'manual')) ? ok() : fail(say(langOf(req), 'This merchant is read-only.'));
  // A day that does not exist (30 February) would be read as another week.
  if (!isDay(b.week)) return fail(say(langOf(req), 'Date is not valid.'));
  const r = await publishWeek(c.merchantId, String(b.week));
  return r.ok ? ok({ count: r.count }) : fail(say(langOf(req), r.error));
});
