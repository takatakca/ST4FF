import { spoken } from '@/lib/domain/spoken';
import { langOf, say } from '@/lib/domain/errors';
import { isCtx, requireMerchantOrDevice } from '@/lib/core/guard';
import { fail, ok } from '@/lib/core/http';
import { teamWeek } from '@/lib/domain/team-week';
import { tierAtLeast } from '@/lib/app';

export const dynamic = 'force-dynamic';

// Premium: this week's planned schedule for a team device (or a signed-in person). No wages, no reasons.
export const GET = spoken(async (req: Request) => {
  const c = await requireMerchantOrDevice(req, 'premium', { action: 'staff.team_week', kind: 'team' });
  if (!isCtx(c)) return c;
  const r = await teamWeek(c.merchantId, 0, tierAtLeast(c.tier, 'vip'));
  return r.ok ? ok({ from: r.from, to: r.to, days: r.days }) : fail(say(langOf(req), r.error), 502);
});
