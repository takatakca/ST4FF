import { isCtx, requireMerchant } from '@/lib/core/guard';
import { fail, ok, readJson } from '@/lib/core/http';
import { saveRules } from '@/lib/domain/rules';

export const dynamic = 'force-dynamic';

// VIP: { weekHours?, multiplier?, breakAfterHours?, lateGraceMinutes? } — overtime and alert rules.
export async function PUT(req: Request) {
  const c = await requireMerchant(req, 'vip', { action: 'staff.wages' });
  if (!isCtx(c)) return c;
  const b = await readJson(req);
  if (!b) return fail('JSON body required');
  const r = await saveRules(c.merchantId, b);
  return r.ok ? ok({ rules: r.rules }) : fail(r.error);
}
