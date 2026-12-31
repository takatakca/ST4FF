import { isCtx, requireMerchant } from '@/lib/core/guard';
import { fail, ok } from '@/lib/core/http';
import { localDate } from '@/lib/core/time';
import { weekOf, weekReport } from '@/lib/domain/staff';

export const dynamic = 'force-dynamic';

// VIP: this week's alerts (late, shift left open, break to check), computed live from Clover shifts.
export async function GET(req: Request) {
  const c = await requireMerchant(req, 'vip', { action: 'staff.view' });
  if (!isCtx(c)) return c;
  const w = weekOf(localDate());
  const r = await weekReport(c.merchantId, w.from, w.to);
  return r.ok ? ok({ ...w, alerts: r.alerts }) : fail(r.error, 502);
}
